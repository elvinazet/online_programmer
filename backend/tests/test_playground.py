"""Песочница: разовый запуск кода с вводом (Python и C++, ошибки, права)."""


def _h(tokens):
    return {"Authorization": f"Bearer {tokens['access_token']}"}


def _run(client, tok, language, code, stdin=""):
    return client.post("/api/run", json={"language": language, "source_code": code, "stdin": stdin}, headers=_h(tok))


def test_run_requires_auth(client):
    assert client.post("/api/run", json={"language": "python", "source_code": "print(1)"}).status_code == 401


def test_run_python_with_stdin(client, register_verify_login):
    tok = register_verify_login("pg1@e.com")
    r = _run(client, tok, "python", "a,b=map(int,input().split())\nprint(a+b)\n", "2 3\n")
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["status"] == "ok" and body["stdout"].strip() == "5"


def test_run_cpp_hello(client, register_verify_login):
    tok = register_verify_login("pg2@e.com")
    code = '#include <iostream>\nint main(){int a;std::cin>>a;std::cout<<"x"<<a*2<<std::endl;}\n'
    body = _run(client, tok, "cpp", code, "21\n").json()
    assert body["status"] == "ok" and body["stdout"].strip() == "x42"


def test_run_cpp_compile_error(client, register_verify_login):
    tok = register_verify_login("pg3@e.com")
    body = _run(client, tok, "cpp", "int main(){ return }").json()
    assert body["status"] == "compile_error" and body["compile_output"]


def test_run_python_runtime_error_shows_stderr(client, register_verify_login):
    tok = register_verify_login("pg4@e.com")
    body = _run(client, tok, "python", "print(1/0)\n").json()
    assert body["status"] == "runtime_error" and "ZeroDivisionError" in body["stderr"]


def test_run_teacher_allowed(client, register_verify_login):
    tok = register_verify_login("pg5@e.com", role="teacher")
    assert _run(client, tok, "python", "print('hi')").json()["stdout"].strip() == "hi"
