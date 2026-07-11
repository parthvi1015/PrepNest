"""Evaluation app URL routing."""
from django.urls import path
from apps.evaluation.views import (
    AnswerSubmitView,
    InterviewResultsView,
    AnswerDetailView
)

urlpatterns = [
    path('submit/', AnswerSubmitView.as_view(), name='evaluation-submit'),
    path('interview/<str:interview_id>/results/', InterviewResultsView.as_view(), name='evaluation-results'),
    path('answer/<str:answer_id>/', AnswerDetailView.as_view(), name='evaluation-detail'),
]
