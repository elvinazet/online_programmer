"""Аудит: права доступа между учителями и учениками, лимиты, валидация."""
import pytest


def _h(t):
    return {"Authorization": f"Bearer {t['access_token']}"}


@pytest.fixture
def two_teachers(client, register_verify_login):
    a = _h(register_verify_login("ta@e.com", role="teacher"))
    b = _h(register_verify_login("tb@e.com", role="teacher"))
    s = _h(register_verify_login("sa@e.com", role="student"))
    course = client.post("/api/courses", json={"title": "A", "language": "python"}, headers=a).json()
    lv = client.post(f"/api/courses/{course['id']}/levels", json={"name": "beginner"}, headers=a).json()
    lv2 = client.post(f"/api/courses/{course['id']}/levels", json={"name": "intermediate"}, headers=a).json()
    md = client.post(f"/api/levels/{lv['id']}/modules", json={"title": "M"}, headers=a).json()
    les = client.post(f"/api/modules/{md['id']}/lessons", json={"title": "L"}, headers=a).json()
    q = client.post(f"/api/modules/{md['id']}/questions", json={
        "type": "single_choice", "prompt_md": "?", "options": ["a", "b"], "correct_answer": {"correct": 1}}, headers=a).json()
    client.post(f"/api/lessons/{les['id']}/questions", json={"question_id": q["id"]}, headers=a)
    pid = client.post("/api/problems", json={"title": "P", "tags": ["x", "x"]}, headers=a).json()["id"]
    client.post(f"/api/problems/{pid}/tests", json={"input": "1\n", "expected_output": "1\n"}, headers=a)
    return {"a": a, "b": b, "s": s, "course": course["id"], "level": lv["id"], "level2": lv2["id"],
            "module": md["id"], "lesson": les["id"], "problem": pid}


def test_other_teacher_cannot_edit_or_read_answers(client, two_teachers):
    t, b = two_teachers, two_teachers["b"]
    assert client.patch(f"/api/courses/{t['course']}", json={"title": "X"}, headers=b).status_code == 403
    assert client.patch(f"/api/lessons/{t['lesson']}", json={"title": "X"}, headers=b).status_code == 403
    assert client.post(f"/api/levels/{t['level']}/modules", json={"title": "X"}, headers=b).status_code == 403
    assert client.get(f"/api/lessons/{t['lesson']}/questions", headers=b).status_code == 403
    assert client.get(f"/api/modules/{t['module']}/questions", headers=b).status_code == 403
    assert client.post(f"/api/problems/{t['problem']}/tests",
                       json={"input": "", "expected_output": ""}, headers=b).status_code == 403
    # автор — может
    assert client.get(f"/api/lessons/{t['lesson']}/questions", headers=t["a"]).status_code == 200


def test_duplicate_tags_do_not_crash(client, two_teachers):
    p = client.get(f"/api/problems/{two_teachers['problem']}", headers=two_teachers["a"]).json()
    assert p["tags"] == ["x"]


def test_exam_rules(client, two_teachers):
    t = two_teachers
    # экзамен не может открывать уровни чужого курса
    r = client.post("/api/exams", json={"title": "E", "target_level_id": t["level2"]}, headers=t["b"])
    assert r.status_code == 403
    # порог ниже 30% и отрицательная длительность запрещены
    assert client.post("/api/exams", json={"title": "E", "pass_threshold": 0}, headers=t["a"]).status_code == 422
    assert client.post("/api/exams", json={"title": "E", "duration_seconds": -5}, headers=t["a"]).status_code == 422
    # пустой экзамен нельзя опубликовать
    e = client.post("/api/exams", json={"title": "E", "level_from_id": t["level2"], "target_level_id": t["level2"]},
                    headers=t["a"]).json()
    assert client.patch(f"/api/exams/{e['id']}", json={"is_published": True}, headers=t["a"]).status_code == 400
    client.post(f"/api/exams/{e['id']}/theory", json={"module_id": t["module"], "num_questions": 1}, headers=t["a"])
    assert client.patch(f"/api/exams/{e['id']}", json={"is_published": True}, headers=t["a"]).status_code == 200
    # экзамен с закрытого уровня ученик начать не может
    assert client.post(f"/api/exams/{e['id']}/attempts", headers=t["s"]).status_code == 403


def test_teacher_sees_only_own_exam_attempts_and_group_code(client, two_teachers):
    t = two_teachers
    e = client.post("/api/exams", json={"title": "E"}, headers=t["a"]).json()
    client.post(f"/api/exams/{e['id']}/problems", json={"problem_id": t["problem"]}, headers=t["a"])
    client.patch(f"/api/exams/{e['id']}", json={"is_published": True}, headers=t["a"])
    att = client.post(f"/api/exams/{e['id']}/attempts", headers=t["s"]).json()
    sub = client.post(f"/api/attempts/{att['id']}/problems/{t['problem']}/submissions",
                      json={"language": "python", "source_code": "print(1)"}, headers=t["s"]).json()
    client.post(f"/api/attempts/{att['id']}/submit", headers=t["s"])
    # чужой учитель не видит ни попытку, ни разбор, ни код ученика
    assert client.get(f"/api/attempts/{att['id']}", headers=t["b"]).status_code == 404
    assert client.get(f"/api/attempts/{att['id']}/analysis", headers=t["b"]).status_code == 404
    assert client.get(f"/api/submissions/{sub['id']}", headers=t["b"]).status_code == 404
    # автор экзамена видит попытку; код — только если ученик в его группе
    assert client.get(f"/api/attempts/{att['id']}", headers=t["a"]).status_code == 200
    assert client.get(f"/api/submissions/{sub['id']}", headers=t["a"]).status_code == 404
    gid = client.post("/api/groups", json={"name": "G"}, headers=t["a"]).json()["id"]
    client.post(f"/api/groups/{gid}/members", json={"student_email": "sa@e.com"}, headers=t["a"])
    assert client.get(f"/api/submissions/{sub['id']}", headers=t["a"]).status_code == 200


@pytest.mark.parametrize("answer", ["x" * 301, {"a": 1}, [True], ["1"]])
def test_quiz_rejects_bad_answers(client, two_teachers, answer):
    t = two_teachers
    qid = client.get(f"/api/lessons/{t['lesson']}", headers=t["s"]).json()["questions"][0]["id"]
    r = client.post(f"/api/lessons/{t['lesson']}/quiz", json={"answers": [{"question_id": qid, "answer": answer}]},
                    headers=t["s"])
    assert r.status_code == 422


def test_huge_source_rejected(client, two_teachers):
    r = client.post(f"/api/problems/{two_teachers['problem']}/submissions",
                    json={"language": "python", "source_code": "#" * 100_001}, headers=two_teachers["s"])
    assert r.status_code == 422


def test_reset_token_single_use(client, register_verify_login, mailbox):
    register_verify_login("ru@e.com")
    client.post("/api/auth/forgot-password", json={"email": "ru@e.com"})
    tok = mailbox["reset"]["ru@e.com"][-1]
    assert client.post("/api/auth/reset-password", json={"token": tok, "new_password": "brandnew123"}).status_code == 200
    assert client.post("/api/auth/reset-password", json={"token": tok, "new_password": "again12345"}).status_code == 400


def test_exam_multiple_choice_rejects_tricks():
    from types import SimpleNamespace
    from app.models.quiz import QuestionType
    from app.services.exam import grade_attempt_question
    q = SimpleNamespace(type=QuestionType.multiple_choice, options=["a", "b", "c"], correct_answer={"correct": [0, 2]})
    order = [2, 0, 1]  # показанный 0 → исходный 2, показанный 1 → исходный 0
    assert grade_attempt_question(q, order, [0, 1]) is True
    assert grade_attempt_question(q, order, [0, -2]) is False   # отрицательный индекс
    assert grade_attempt_question(q, order, [0, 1, 1]) is False  # повтор
    assert grade_attempt_question(q, order, [True, 0]) is False
    assert grade_attempt_question(q, None, [0, 2]) is True
    sc = SimpleNamespace(type=QuestionType.single_choice, options=["a", "b"], correct_answer={"correct": 1})
    assert grade_attempt_question(sc, None, True) is False
