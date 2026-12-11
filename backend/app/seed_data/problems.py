"""Задачи, сборники и экзамены демо-контента.

Для задач с полем `ref` ожидаемый вывод тестов вычисляется эталонным решением —
так тесты гарантированно согласованы с условием.
"""
from app.models.content import LevelName
from app.models.problem import CollectionDifficulty, CollectionTopic


# --- эталонные решения новых задач --------------------------------------------
def _lucky(inp: str) -> str:
    s = inp.strip()
    return "YES" if sum(map(int, s[:3])) == sum(map(int, s[3:])) else "NO"


def _binary(inp: str) -> str:
    return bin(int(inp))[2:]


def _longest_word(inp: str) -> str:
    best = ""
    for w in inp.split():
        if len(w) > len(best):
            best = w
    return best


def _roman(inp: str) -> str:
    n = int(inp)
    table = [(1000, "M"), (900, "CM"), (500, "D"), (400, "CD"), (100, "C"), (90, "XC"),
             (50, "L"), (40, "XL"), (10, "X"), (9, "IX"), (5, "V"), (4, "IV"), (1, "I")]
    out = ""
    for value, sym in table:
        while n >= value:
            out += sym
            n -= value
    return out


def _sort_array(inp: str) -> str:
    nums = list(map(int, inp.split()))[1:]
    return " ".join(map(str, sorted(nums)))


def _bsearch(inp: str) -> str:
    lines = inp.strip().split("\n")
    a = list(map(int, lines[1].split()))
    pos = {v: i + 1 for i, v in reversed(list(enumerate(a)))}
    queries = list(map(int, lines[3].split()))
    return " ".join(str(pos.get(q, -1)) for q in queries)


def _is_prime(inp: str) -> str:
    n = int(inp)
    if n < 2:
        return "NO"
    i = 2
    while i * i <= n:
        if n % i == 0:
            return "NO"
        i += 1
    return "YES"


def _fib(inp: str) -> str:
    n = int(inp)
    a, b = 0, 1
    for _ in range(n):
        a, b = b, a + b
    return str(a)


def _prefix(inp: str) -> str:
    lines = inp.strip().split("\n")
    a = list(map(int, lines[1].split()))
    pre = [0]
    for x in a:
        pre.append(pre[-1] + x)
    out = []
    for line in lines[3:]:
        lo, hi = map(int, line.split())
        out.append(str(pre[hi] - pre[lo - 1]))
    return "\n".join(out)


def _lis(inp: str) -> str:
    import bisect

    a = list(map(int, inp.split()))[1:]
    tails: list[int] = []
    for x in a:
        i = bisect.bisect_left(tails, x)
        if i == len(tails):
            tails.append(x)
        else:
            tails[i] = x
    return str(len(tails))


def _sieve(inp: str) -> str:
    n = int(inp)
    if n < 2:
        return "0"
    flags = bytearray([1]) * (n + 1)
    flags[0] = flags[1] = 0
    i = 2
    while i * i <= n:
        if flags[i]:
            flags[i * i :: i] = bytearray(len(flags[i * i :: i]))
        i += 1
    return str(sum(flags))


def _coins(inp: str) -> str:
    nums = list(map(int, inp.split()))
    k, coins, s = nums[0], nums[1 : 1 + nums[0]], nums[1 + nums[0]]
    inf = float("inf")
    dp = [0] + [inf] * s
    for v in range(1, s + 1):
        for c in coins:
            if c <= v and dp[v - c] + 1 < dp[v]:
                dp[v] = dp[v - c] + 1
    return str(dp[s]) if dp[s] != inf else "-1"


PROBLEMS = [
    # --- тренировки: light -------------------------------------------------
    {"title": "A + B", "rating": 800, "tags": ["math", "implementation"],
     "statement_md": "Даны два целых числа *a* и *b*. Выведите их сумму.\n\n**Ввод:** два числа через пробел.\n\n**Вывод:** одно число.",
     "tests": [("2 3\n", "5\n", True), ("10 20\n", "30\n", True), ("-5 5\n", "0\n", False), ("1000000 1\n", "1000001\n", False)]},
    {"title": "Площадь прямоугольника", "rating": 800, "tags": ["math", "implementation"],
     "statement_md": "Даны стороны прямоугольника *a* и *b*. Выведите его площадь.",
     "tests": [("3 4\n", "12\n", True), ("5 5\n", "25\n", False), ("1 100\n", "100\n", False)]},
    {"title": "Максимум из двух", "rating": 800, "tags": ["implementation"],
     "statement_md": "Даны два целых числа. Выведите большее из них.",
     "tests": [("3 7\n", "7\n", True), ("10 2\n", "10\n", False), ("4 4\n", "4\n", False)]},
    {"title": "Чётное число", "rating": 800, "tags": ["implementation"],
     "statement_md": "Дано целое число *n*. Выведите `YES`, если оно чётное, иначе `NO`.",
     "tests": [("4\n", "YES\n", True), ("7\n", "NO\n", False), ("0\n", "YES\n", False)]},
    # --- тренировки: medium ------------------------------------------------
    {"title": "Сумма до N", "rating": 900, "tags": ["math"],
     "statement_md": "Дано число *n* (1 ≤ n ≤ 10⁶). Выведите сумму `1 + 2 + ... + n`.",
     "tests": [("5\n", "15\n", True), ("1\n", "1\n", False), ("100\n", "5050\n", False), ("1000000\n", "500000500000\n", False)]},
    {"title": "Сумма цифр числа", "rating": 900, "tags": ["implementation", "math"],
     "statement_md": "Дано натуральное число *n*. Выведите сумму его цифр.",
     "tests": [("123\n", "6\n", True), ("1000\n", "1\n", False), ("99\n", "18\n", False)]},
    {"title": "Разворот строки", "rating": 1000, "tags": ["strings"],
     "statement_md": "Дана строка из латинских букв без пробелов. Выведите её символы в обратном порядке.",
     "tests": [("hello\n", "olleh\n", True), ("abc\n", "cba\n", False), ("a\n", "a\n", False)]},
    {"title": "Палиндром", "rating": 1100, "tags": ["strings", "implementation"],
     "statement_md": "Дана строка из латинских букв. Выведите `YES`, если она читается одинаково в обе стороны, иначе `NO`.",
     "tests": [("level\n", "YES\n", True), ("hello\n", "NO\n", False), ("a\n", "YES\n", False)]},
    # --- тренировки: hard --------------------------------------------------
    {"title": "Счастливый билет", "rating": 1100, "tags": ["implementation", "strings"],
     "statement_md": "Номер билета — 6 цифр. Билет счастливый, если сумма первых трёх цифр равна сумме последних трёх. "
                     "Выведите `YES` или `NO`.",
     "ref": _lucky, "inputs": [("123060\n", True), ("123456\n", True), ("000000\n", False), ("999998\n", False), ("385916\n", False)]},
    {"title": "Двоичная запись", "rating": 1200, "tags": ["math", "implementation"],
     "statement_md": "Дано целое число *n* (0 ≤ n ≤ 10¹⁸). Выведите его запись в двоичной системе без ведущих нулей.",
     "ref": _binary, "inputs": [("5\n", True), ("0\n", False), ("1024\n", False), ("1000000000000000000\n", False)]},
    {"title": "Самое длинное слово", "rating": 1200, "tags": ["strings"],
     "statement_md": "Дана строка из слов, разделённых пробелами. Выведите самое длинное слово. "
                     "Если таких несколько — то, что встречается раньше.",
     "ref": _longest_word, "inputs": [("я люблю программировать\n", True), ("кот пёс ёж\n", False), ("abc de fghij klmno\n", False)]},
    {"title": "Римские цифры", "rating": 1300, "tags": ["implementation", "greedy"],
     "statement_md": "Дано число *n* (1 ≤ n ≤ 3999). Запишите его римскими цифрами (I, V, X, L, C, D, M).",
     "ref": _roman, "inputs": [("4\n", True), ("1994\n", True), ("3999\n", False), ("58\n", False), ("9\n", False)]},
    # --- алгоритмы: light --------------------------------------------------
    {"title": "Максимум массива", "rating": 900, "tags": ["implementation"],
     "statement_md": "В первой строке число *n*, во второй — *n* целых чисел. Выведите максимальное.",
     "tests": [("3\n1 5 3\n", "5\n", True), ("1\n42\n", "42\n", False), ("5\n-1 -2 -3 -4 -5\n", "-1\n", False)]},
    {"title": "Факториал", "rating": 1000, "tags": ["math"],
     "statement_md": "Дано число *n* (0 ≤ n ≤ 20). Выведите *n*! (факториал).",
     "tests": [("3\n", "6\n", True), ("5\n", "120\n", False), ("0\n", "1\n", False), ("20\n", "2432902008176640000\n", False)]},
    {"title": "НОД", "rating": 1100, "tags": ["math", "number theory"],
     "statement_md": "Даны два натуральных числа *a* и *b*. Выведите их наибольший общий делитель.",
     "tests": [("12 18\n", "6\n", True), ("7 13\n", "1\n", False), ("100 75\n", "25\n", False)]},
    {"title": "Количество делителей", "rating": 1200, "tags": ["math"],
     "statement_md": "Дано число *n* (1 ≤ n ≤ 10⁹). Выведите количество его натуральных делителей.",
     "tests": [("6\n", "4\n", True), ("1\n", "1\n", False), ("12\n", "6\n", False), ("1000000000\n", "100\n", False)]},
    # --- алгоритмы: medium -------------------------------------------------
    {"title": "Сортировка массива", "rating": 1000, "tags": ["sortings"],
     "statement_md": "В первой строке *n*, во второй — *n* целых чисел. Выведите их по возрастанию через пробел.",
     "ref": _sort_array, "inputs": [("5\n3 1 4 1 5\n", True), ("1\n7\n", False), ("6\n-2 10 0 -2 8 3\n", False)]},
    {"title": "Простое число", "rating": 1100, "tags": ["math", "number theory"],
     "statement_md": "Дано *n* (1 ≤ n ≤ 10¹²). Выведите `YES`, если число простое, иначе `NO`. "
                     "Подсказка: делители достаточно проверять до √n.",
     "ref": _is_prime, "inputs": [("7\n", True), ("1\n", False), ("1000000007\n", False), ("999999999989\n", False), ("1000000000000\n", False)]},
    {"title": "Числа Фибоначчи", "rating": 1100, "tags": ["math", "dp"],
     "statement_md": "F(0) = 0, F(1) = 1, F(n) = F(n−1) + F(n−2). Дано *n* (0 ≤ n ≤ 90). Выведите F(n).",
     "ref": _fib, "inputs": [("10\n", True), ("0\n", False), ("1\n", False), ("90\n", False)]},
    {"title": "Бинарный поиск", "rating": 1200, "tags": ["binary search"],
     "statement_md": "Дан отсортированный массив из *n* чисел и *q* запросов. Для каждого запроса выведите позицию "
                     "(с 1) первого вхождения числа или `-1`, если его нет. Ответы — через пробел.\n\n"
                     "**Ввод:** n, массив, q, запросы — каждое на своей строке.",
     "ref": _bsearch, "inputs": [("5\n1 3 3 7 9\n3\n3 4 9\n", True), ("1\n5\n2\n5 6\n", False), ("6\n2 4 6 8 10 12\n4\n12 2 7 6\n", False)]},
    # --- алгоритмы: hard ---------------------------------------------------
    {"title": "Префиксные суммы", "rating": 1300, "tags": ["prefix sums"],
     "statement_md": "Дан массив из *n* чисел и *q* запросов `l r`. Для каждого выведите сумму элементов с *l* по *r* "
                     "(с 1) на отдельной строке. Решение должно работать за O(n + q).",
     "ref": _prefix, "inputs": [("5\n1 2 3 4 5\n3\n1 5\n2 3\n4 4\n", True), ("3\n-1 10 -3\n2\n1 3\n2 2\n", False)]},
    {"title": "Решето Эратосфена", "rating": 1300, "tags": ["math", "number theory"],
     "statement_md": "Дано *n* (1 ≤ n ≤ 10⁶). Выведите, сколько простых чисел не превосходят *n*.",
     "ref": _sieve, "inputs": [("10\n", True), ("1\n", False), ("100\n", False), ("1000000\n", False)]},
    {"title": "Наибольшая возрастающая подпоследовательность", "rating": 1500, "tags": ["dp", "binary search"],
     "statement_md": "В первой строке *n* (n ≤ 10⁵), во второй — *n* чисел. Выведите длину наибольшей строго "
                     "возрастающей подпоследовательности.",
     "ref": _lis, "inputs": [("6\n10 9 2 5 3 7\n", True), ("1\n5\n", False), ("8\n0 8 4 12 2 10 6 14\n", False), ("4\n3 3 3 3\n", False)]},
    {"title": "Размен монет", "rating": 1500, "tags": ["dp"],
     "statement_md": "Есть *k* видов монет (каждого — сколько угодно) и сумма *s* (s ≤ 10⁴). Выведите наименьшее "
                     "число монет, которыми можно набрать *s*, или `-1`, если нельзя.\n\n"
                     "**Ввод:** k, затем k номиналов, затем s. Жадный алгоритм здесь не всегда работает!",
     "ref": _coins, "inputs": [("3\n1 3 4\n6\n", True), ("1\n2\n3\n", False), ("2\n5 7\n24\n", False), ("3\n1 5 10\n0\n", False)]},
]

# Сборники: тема × режим → названия задач
COLLECTIONS = [
    {"topic": CollectionTopic.training, "difficulty": CollectionDifficulty.light, "title": "Тренировки · Light",
     "description": "Разминка: ввод-вывод, арифметика и условия. Идеально для первых шагов.",
     "problems": ["A + B", "Площадь прямоугольника", "Максимум из двух", "Чётное число"]},
    {"topic": CollectionTopic.training, "difficulty": CollectionDifficulty.medium, "title": "Тренировки · Medium",
     "description": "Циклы, цифры числа и работа со строками.",
     "problems": ["Сумма до N", "Сумма цифр числа", "Разворот строки", "Палиндром"]},
    {"topic": CollectionTopic.training, "difficulty": CollectionDifficulty.hard, "title": "Тренировки · Hard",
     "description": "Задачи посложнее: системы счисления, разбор строк и римские цифры.",
     "problems": ["Счастливый билет", "Двоичная запись", "Самое длинное слово", "Римские цифры"]},
    {"topic": CollectionTopic.algorithms, "difficulty": CollectionDifficulty.light, "title": "Алгоритмы · Light",
     "description": "Первые алгоритмы: поиск максимума, факториал, НОД и делители.",
     "problems": ["Максимум массива", "Факториал", "НОД", "Количество делителей"]},
    {"topic": CollectionTopic.algorithms, "difficulty": CollectionDifficulty.medium, "title": "Алгоритмы · Medium",
     "description": "Сортировка, проверка на простоту, Фибоначчи и бинарный поиск.",
     "problems": ["Сортировка массива", "Простое число", "Числа Фибоначчи", "Бинарный поиск"]},
    {"topic": CollectionTopic.algorithms, "difficulty": CollectionDifficulty.hard, "title": "Алгоритмы · Hard",
     "description": "Олимпиадная классика: префиксные суммы, решето и динамическое программирование.",
     "problems": ["Префиксные суммы", "Решето Эратосфена", "Наибольшая возрастающая подпоследовательность", "Размен монет"]},
]

# theory: (course_title, level_name, module_title, num_questions)
EXAMS = [
    {"title": "Экзамен: Python Beginner → Intermediate",
     "from": ("Python с нуля", LevelName.beginner), "target": ("Python с нуля", LevelName.intermediate),
     "duration": 3600, "threshold": 0.7,
     "practical": ["A + B", "Сумма до N", "Чётное число"],
     "theory": [("Python с нуля", LevelName.beginner, "Основы", 4),
                ("Python с нуля", LevelName.beginner, "Условия и циклы", 4)]},
    {"title": "Экзамен: Python Intermediate → Advanced",
     "from": ("Python с нуля", LevelName.intermediate), "target": ("Python с нуля", LevelName.advanced),
     "duration": 4200, "threshold": 0.7,
     "practical": ["Максимум массива", "Разворот строки", "НОД"],
     "theory": [("Python с нуля", LevelName.intermediate, "Коллекции", 4),
                ("Python с нуля", LevelName.intermediate, "Функции и алгоритмы", 4)]},
    {"title": "Экзамен: C++ Beginner → Intermediate",
     "from": ("C++ с нуля", LevelName.beginner), "target": ("C++ с нуля", LevelName.intermediate),
     "duration": 3600, "threshold": 0.7,
     "practical": ["Площадь прямоугольника", "Максимум из двух", "Сумма цифр числа"],
     "theory": [("C++ с нуля", LevelName.beginner, "Основы C++", 4),
                ("C++ с нуля", LevelName.beginner, "Циклы", 3)]},
]


def problem_tests(pd: dict) -> list[tuple[str, str, bool]]:
    """Тесты задачи: явные или вычисленные эталоном."""
    if "tests" in pd:
        return pd["tests"]
    return [(inp, pd["ref"](inp) + "\n", sample) for inp, sample in pd["inputs"]]
