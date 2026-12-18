from datetime import datetime
from typing import Literal
from pydantic import BaseModel, EmailStr, Field


class RegisterRequest(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: dict


class CourseCreate(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    description: str = Field(default="", max_length=2000)
    subject: str = Field(default="General", max_length=80)
    image_url: str = Field(default="", max_length=500)


class CourseUpdate(CourseCreate):
    pass


class AnswerSubmission(BaseModel):
    question_id: str
    answer: str = ""
    self_assessment: str | None = None


class GenerateQuestionsRequest(BaseModel):
    course_id: str
