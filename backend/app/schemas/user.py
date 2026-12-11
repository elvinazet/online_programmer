"""Схемы профиля и вывода пользователя."""
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.models.user import UserRole


def _check_url(value: str | None) -> str | None:
    """Ссылку на фото принимаем только http(s) — без javascript:/data: и прочего."""
    if value is None:
        return None
    value = value.strip()
    if value == "":
        return ""
    if not (value.startswith("https://") or value.startswith("http://")):
        raise ValueError("Ссылка на фото должна начинаться с http:// или https://")
    return value


class StudentProfileOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    avatar_url: str | None = None
    codeforces_handle: str | None = None
    bio: str | None = None
    stars: int = 0


class TeacherProfileOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    display_name: str | None = None
    bio: str | None = None
    avatar_url: str | None = None


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: EmailStr
    role: UserRole
    email_verified: bool
    first_name: str | None = None
    last_name: str | None = None
    student_profile: StudentProfileOut | None = None
    teacher_profile: TeacherProfileOut | None = None


class ProfileUpdate(BaseModel):
    """Общее обновление профиля. Пустая строка очищает поле, None — не трогает."""

    first_name: str | None = Field(None, max_length=100)
    last_name: str | None = Field(None, max_length=100)
    bio: str | None = Field(None, max_length=1000)
    avatar_url: str | None = Field(None, max_length=500)
    codeforces_handle: str | None = Field(None, max_length=100)
    display_name: str | None = Field(None, max_length=255)

    _url = field_validator("avatar_url")(classmethod(lambda cls, v: _check_url(v)))


class StudentProfileUpdate(BaseModel):
    avatar_url: str | None = Field(None, max_length=500)
    codeforces_handle: str | None = Field(None, max_length=100)

    _url = field_validator("avatar_url")(classmethod(lambda cls, v: _check_url(v)))


class TeacherProfileUpdate(BaseModel):
    display_name: str | None = Field(None, max_length=255)
    bio: str | None = Field(None, max_length=1000)
    avatar_url: str | None = Field(None, max_length=500)

    _url = field_validator("avatar_url")(classmethod(lambda cls, v: _check_url(v)))
