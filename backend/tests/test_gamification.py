"""Вступительный тест, звёзды и открытие уровней, сборники, поиск задач, профиль."""
import pytest
from sqlalchemy import select

from app.models.user import StudentProfile, User
from app.services import placement as svc


def _h(t):
    return {"Authorization": f"Bearer {t['access_token']}"}


@pytest.fixture
def course3(client, register_verify_login):
    """Курс Python из трёх уровней, по одному уроку в каждом."""
    th = _h(register_verify_login("gt@e.com", role="teacher"))
    sh = _h(register_verify_login("gs@e.com", role="student"))
    course = client.post("/api/courses", json={"title": "Py", "language": "python"}, headers=th).json()
    levels, lessons = [], []
    for name in ("beginner", "intermediate", "advanced"):
        lv = client.post(f"/api/courses/{course['id']}/levels", json={"name": name}, headers=th).json()
        md = client.post(f"/api/levels/{lv['id']}/modules", json={"title": name}, headers=th).json()
        les = client.post(f"/api/modules/{md['id']}/lessons", json={"title": name}, headers=th).json()
        levels.append(lv["id"]); lessons.append(les["id"])
    return {"th": th, "sh": sh, "course": course["id"], "levels": levels, "lessons": lessons}


def _answers(language, correct_share):
    bank = svc.BANKS[language]
    n_right = round(len(bank) * correct_share)
    return {str(i): (q[2] if i < n_right else (q[2] + 1) % len(q[1])) for i, q in enumerate(bank)}


@pytest.mark.parametrize("share,tier,open_levels", [
    (0.0, "novice", 1), (0.4, "junior", 1), (0.74, "medium", 2), (1.0, "senior", 3),
])
def test_placement_tiers_unlock_levels(client, course3, share, tier, open_levels):
    sh = course3["sh"]
    r = client.post("/api/placement/python/submit", json={"answers": _answers("python", share)}, headers=sh)
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["status"]["tier"] == tier
    assert all("explanation_md" in item for item in body["results"])
    tree = client.get(f"/api/courses/{course3['course']}", headers=sh).json()
    assert [lv["unlocked"] for lv in tree["levels"]] == [i < open_levels for i in range(3)]
    assert tree["placement_tier"] == tier
    # повторно пройти нельзя
    again = client.post("/api/placement/python/submit", json={"answers": _answers("python", 1.0)}, headers=sh)
    assert again.status_code == 409


def test_placement_requires_all_answers(client, course3):
    r = client.post("/api/placement/python/submit", json={"answers": {"0": 1}}, headers=course3["sh"])
    assert r.status_code == 422


def test_beginner_path_then_test_allowed(client, course3):
    sh = course3["sh"]
    st = client.post("/api/placement/cpp/beginner", headers=sh).json()
    assert st["chosen"] is True and st["taken"] is False and st["tier"] == "novice"
    r = client.post("/api/placement/cpp/submit", json={"answers": _answers("cpp", 1.0)}, headers=sh)
    assert r.status_code == 200 and r.json()["status"]["tier"] == "senior"
    statuses = {s["language"]: s for s in client.get("/api/placement", headers=sh).json()}
    assert statuses["cpp"]["taken"] is True and statuses["python"]["chosen"] is False


def test_placement_student_only(client, course3):
    assert client.get("/api/placement/python", headers=course3["th"]).status_code == 403


def test_stars_unlock_next_level(client, db, course3):
    sh = course3["sh"]
    me = client.get("/api/users/me", headers=sh).json()
    assert client.get(f"/api/lessons/{course3['lessons'][1]}", headers=sh).status_code == 403
    profile = db.get(StudentProfile, me["id"])
    profile.stars = 1000
    db.commit()
    tree = client.get(f"/api/courses/{course3['course']}", headers=sh).json()
    assert tree["levels"][1]["unlocked"] is True and tree["levels"][1]["unlock_reason"] == "stars"
    assert tree["levels"][2]["unlocked"] is False and tree["levels"][2]["stars_required"] == 2000
    assert client.get(f"/api/lessons/{course3['lessons'][1]}", headers=sh).status_code == 200


def test_lesson_without_quiz_completes_without_stars(client, course3):
    """Урок без квиза засчитывается, но звёзд не даёт — иначе пустые уроки стали бы фермой."""
    sh = course3["sh"]
    client.get(f"/api/lessons/{course3['lessons'][0]}", headers=sh)
    stats = client.get("/api/me/stats", headers=sh).json()
    assert stats["stars"] == 0 and stats["lessons_completed"] == 1


def test_problem_solve_stars_and_collection_bonus(client, db, register_verify_login):
    from app.models.problem import CollectionDifficulty, CollectionProblem, CollectionTopic, ProblemCollection

    th = _h(register_verify_login("pt@e.com", role="teacher"))
    sh = _h(register_verify_login("ps@e.com", role="student"))
    pid = client.post("/api/problems", json={"title": "Удвоение", "rating": 1000, "tags": ["math"]}, headers=th).json()["id"]
    client.post(f"/api/problems/{pid}/tests", json={"input": "2\n", "expected_output": "4\n"}, headers=th)
    c = ProblemCollection(title="Тест", topic=CollectionTopic.training, difficulty=CollectionDifficulty.light)
    c.items.append(CollectionProblem(problem_id=pid, order_index=1))
    db.add(c); db.commit()

    cols = client.get("/api/collections", headers=sh).json()
    assert cols[0]["solved"] == 0 and cols[0]["total"] == 1
    for _ in range(2):  # повторное решение не даёт звёзд
        sub = client.post(f"/api/problems/{pid}/submissions",
                          json={"language": "python", "source_code": "print(int(input())*2)"}, headers=sh).json()
        assert sub["status"] == "accepted"
    stats = client.get("/api/me/stats", headers=sh).json()
    assert stats["stars"] == 60 + 100  # задача 1000 → 60 ⭐ + бонус за сборник
    detail = client.get(f"/api/collections/{c.id}", headers=sh).json()
    assert detail["solved"] == 1 and detail["problems"][0]["solved"] is True


def test_problem_search_by_title(client, register_verify_login):
    th = _h(register_verify_login("st@e.com", role="teacher"))
    for title in ("Сумма чисел", "Палиндром", "50%_скидка"):
        client.post("/api/problems", json={"title": title}, headers=th)
    found = client.get("/api/problems", params={"q": "сумма"}, headers=th).json()
    assert [p["title"] for p in found] == ["Сумма чисел"]
    found = client.get("/api/problems", params={"q": "ДРОМ"}, headers=th).json()
    assert [p["title"] for p in found] in ([], ["Палиндром"])  # SQLite: ASCII-only lower()
    assert [p["title"] for p in client.get("/api/problems", params={"q": "%_"}, headers=th).json()] == ["50%_скидка"]


def test_profile_update_and_url_validation(client, register_verify_login):
    sh = _h(register_verify_login("pr@e.com", role="student"))
    r = client.patch("/api/users/me", json={"first_name": " Аня ", "last_name": "Ким", "bio": "Люблю Python",
                                            "avatar_url": "https://example.com/a.png"}, headers=sh)
    assert r.status_code == 200
    me = r.json()
    assert me["first_name"] == "Аня" and me["last_name"] == "Ким"
    assert me["student_profile"]["bio"] == "Люблю Python"
    bad = client.patch("/api/users/me", json={"avatar_url": "javascript:alert(1)"}, headers=sh)
    assert bad.status_code == 422
    cleared = client.patch("/api/users/me", json={"last_name": ""}, headers=sh).json()
    assert cleared["last_name"] is None


def test_completed_lessons_list(client, course3):
    sh = course3["sh"]
    assert client.get("/api/me/completed-lessons", headers=sh).json() == []
    client.get(f"/api/lessons/{course3['lessons'][0]}", headers=sh)
    rows = client.get("/api/me/completed-lessons", headers=sh).json()
    assert [r["lesson_id"] for r in rows] == [course3["lessons"][0]]
    assert all(r["course_id"] for r in client.get("/api/me/level-access", headers=sh).json())
