"""Вступительный тест по языку: банк вопросов, подсчёт, уровень и открытие уровней курса.

Ступени: 0–19% — новичок, 20–69% — junior (оба начинают с Beginner),
70–89% — medium (открыт Intermediate), 90%+ — senior (открыт Advanced).
"""
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.content import Course, CourseLanguage
from app.models.exam import StudentLevelAccess
from app.models.gamification import PlacementTier

# Каждый вопрос: (текст, варианты, индекс правильного, пояснение)
_PY = [
    ("Что выведет `print(3 + 4)`?", ["34", "7", "3 + 4"], 1,
     "Числа 3 и 4 складываются, `print` выводит результат — 7. «34» получилось бы при сложении строк `'3' + '4'`."),
    ("Какой тип у значения `input()`?", ["int", "str", "float"], 1,
     "`input()` всегда возвращает строку. Чтобы получить число, оборачивают: `int(input())`."),
    ("Что выведет `print(7 // 2, 7 % 2)`?", ["3.5 1", "3 1", "3 0"], 1,
     "`//` — целочисленное деление (7 // 2 = 3), `%` — остаток (7 % 2 = 1)."),
    ("Как в Python начинается блок кода после `if x > 0:`?", ["Фигурной скобкой {", "Отступом на следующей строке", "Словом begin"], 1,
     "В Python блоки задаются отступами (обычно 4 пробела). Скобок `{}` для блоков нет."),
    ("Сколько раз выполнится тело `for i in range(2, 6):`?", ["4", "5", "6"], 0,
     "`range(2, 6)` даёт 2, 3, 4, 5 — правая граница не включается. Это 4 повтора."),
    ("Что выведет `print('abc'[-1])`?", ["a", "c", "Ошибку"], 1,
     "Отрицательный индекс считается с конца: `-1` — последний символ, то есть `c`."),
    ("Что вернёт `len([1, [2, 3], 4])`?", ["4", "3", "2"], 1,
     "В списке три элемента: `1`, вложенный список `[2, 3]` и `4`. Вложенный считается одним элементом."),
    ("Какой результат у `[x * x for x in range(4)]`?", ["[1, 4, 9, 16]", "[0, 1, 4, 9]", "[0, 2, 4, 6]"], 1,
     "Списковое включение берёт x = 0, 1, 2, 3 и возводит в квадрат: `[0, 1, 4, 9]`."),
    ("Что выведет код?\n```python\nd = {'a': 1}\nd['b'] = 2\nprint(len(d))\n```", ["1", "2", "Ошибку KeyError"], 1,
     "Присваивание по новому ключу добавляет пару в словарь. Теперь в нём два ключа — 'a' и 'b'."),
    ("Что делает `return` внутри функции?", ["Печатает значение", "Завершает функцию и отдаёт значение", "Повторяет функцию"], 1,
     "`return` сразу завершает функцию и возвращает значение туда, где её вызвали. Печатать значение — работа `print`."),
    ("Что выведет код?\n```python\na = [1, 2, 3]\nb = a\nb.append(4)\nprint(len(a))\n```", ["3", "4", "Ошибку"], 1,
     "`b = a` не копирует список, а даёт второе имя тому же объекту. Добавив в `b`, мы меняем и `a`."),
    ("Что выведет `print(sorted(['b', 'A', 'a']))`?", ["['A', 'a', 'b']", "['a', 'A', 'b']", "['a', 'b', 'A']"], 0,
     "Строки сравниваются по кодам символов: заглавные буквы идут раньше строчных, поэтому 'A' первая."),
    ("Какая сложность у бинарного поиска в отсортированном списке из n элементов?", ["O(n)", "O(log n)", "O(n²)"], 1,
     "Каждый шаг делит отрезок пополам, поэтому шагов около log₂(n)."),
    ("Что выведет код?\n```python\ndef f(n):\n    return 1 if n <= 1 else n * f(n - 1)\nprint(f(4))\n```", ["10", "24", "16"], 1,
     "Это рекурсивный факториал: 4 · 3 · 2 · 1 = 24."),
    ("Что выведет код?\n```python\ntry:\n    print(int('x'))\nexcept ValueError:\n    print('bad')\n```", ["x", "bad", "Программа упадёт"], 1,
     "`int('x')` бросает `ValueError`, его перехватывает `except`, и выводится 'bad'."),
]

_CPP = [
    ("С какой функции начинается выполнение программы на C++?", ["start()", "main()", "run()"], 1,
     "Выполнение любой программы на C++ начинается с функции `main`."),
    ("Каким оператором выводят данные в `cout`?", ["<<", ">>", "->"], 0,
     "`cout << x` — «отправить x в поток вывода». `>>` используется с `cin` для ввода."),
    ("Что выведет `cout << 7 / 2;` если 7 и 2 — целые числа?", ["3.5", "3", "4"], 1,
     "Деление двух `int` в C++ целочисленное: дробная часть отбрасывается, получается 3."),
    ("Как проверить, равно ли `x` пяти?", ["if (x = 5)", "if (x == 5)", "if x equals 5"], 1,
     "`==` — сравнение. Одиночное `=` — присваивание: `if (x = 5)` запишет 5 в x и всегда будет истинным."),
    ("Сколько раз выполнится `for (int i = 0; i < 5; i++)`?", ["4", "5", "6"], 1,
     "i принимает значения 0, 1, 2, 3, 4 — всего 5 раз. При i = 5 условие `i < 5` ложно."),
    ("Какой тип подходит для числа 3.14?", ["int", "double", "char"], 1,
     "`double` хранит дробные числа. `int` отбросил бы дробную часть, `char` хранит один символ."),
    ("Как добавить элемент в конец `vector<int> v`?", ["v.add(5)", "v.push_back(5)", "v.append(5)"], 1,
     "У `vector` для добавления в конец есть метод `push_back`."),
    ("Что выведет код?\n```cpp\nstring s = \"code\";\ncout << s.size();\n```", ["3", "4", "5"], 1,
     "В строке «code» 4 символа, `size()` возвращает длину."),
    ("Что делает `&` в параметре `void f(int& x)`?", ["Передаёт копию", "Передаёт ссылку — функция может изменить x", "Делает x константой"], 1,
     "Параметр-ссылка — это то же самое значение, а не копия. Изменение внутри функции видно снаружи."),
    ("Что выведет код?\n```cpp\nint a = 5;\nint b = a++;\ncout << a << \" \" << b;\n```", ["5 5", "6 5", "6 6"], 1,
     "Постфиксный `a++` сначала отдаёт старое значение (5 записывается в b), потом увеличивает a до 6."),
    ("Какая сложность у `std::sort`?", ["O(n)", "O(n log n)", "O(n²)"], 1,
     "`std::sort` гарантирует O(n log n) сравнений."),
    ("Что вернёт `v.size()` для `vector<int> v(3, 7);`?", ["7", "3", "21"], 1,
     "Конструктор `vector<int> v(3, 7)` создаёт 3 элемента со значением 7. Размер — 3."),
    ("Что выведет код?\n```cpp\nint x = 10;\nint* p = &x;\n*p = 20;\ncout << x;\n```", ["10", "20", "Адрес x"], 1,
     "`p` хранит адрес x, а `*p = 20` записывает 20 по этому адресу, то есть в саму x."),
    ("Что нужно, чтобы применить `binary_search`?", ["Отсортированный диапазон", "Любой вектор", "Только массив char"], 0,
     "Бинарный поиск работает только на отсортированных данных, иначе результат непредсказуем."),
    ("Какой контейнер хранит пары «ключ → значение» в отсортированном порядке ключей?", ["vector", "map", "stack"], 1,
     "`std::map` хранит пары и держит ключи отсортированными (обычно на красно-чёрном дереве)."),
]

BANKS: dict[str, list[tuple]] = {"python": _PY, "cpp": _CPP}


def questions_for(language: str) -> list[dict]:
    """Вопросы без правильных ответов (для ученика)."""
    return [
        {"id": i, "prompt_md": q[0], "options": q[1]}
        for i, q in enumerate(BANKS[language])
    ]


def tier_for(score: int) -> PlacementTier:
    if score >= 90:
        return PlacementTier.senior
    if score >= 70:
        return PlacementTier.medium
    if score >= 20:
        return PlacementTier.junior
    return PlacementTier.novice


def grade(language: str, answers: dict[int, int]) -> tuple[int, list[dict]]:
    bank = BANKS[language]
    results = []
    correct = 0
    for i, (_, options, right, explanation) in enumerate(bank):
        given = answers.get(i)
        ok = isinstance(given, int) and not isinstance(given, bool) and given == right
        correct += int(ok)
        results.append(
            {"id": i, "is_correct": ok, "correct": right, "correct_text": options[right], "explanation_md": explanation}
        )
    return round(correct / len(bank) * 100), results


def unlock_for_tier(db: Session, student_id: int, language: CourseLanguage, tier: PlacementTier) -> list[int]:
    """Открывает уровни курсов этого языка: medium — 2-й уровень, senior — 2-й и 3-й."""
    depth = {PlacementTier.medium: 2, PlacementTier.senior: 3}.get(tier, 1)
    unlocked: list[int] = []
    for course in db.scalars(select(Course).where(Course.language == language)):
        levels = sorted(course.levels, key=lambda lv: lv.order_index)
        for level in levels[1:depth]:
            exists = db.scalar(
                select(StudentLevelAccess).where(
                    StudentLevelAccess.student_id == student_id,
                    StudentLevelAccess.level_id == level.id,
                )
            )
            if exists is None:
                db.add(StudentLevelAccess(student_id=student_id, level_id=level.id, unlocked=True, exam_passed=False))
            elif not exists.unlocked:
                exists.unlocked = True
            unlocked.append(level.id)
    return unlocked
