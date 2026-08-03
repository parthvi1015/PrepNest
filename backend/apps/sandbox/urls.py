"""
Sandbox app URL Configuration.
"""
from django.urls import path
from apps.sandbox.views import CodeSubmitView, CodeResultsView

urlpatterns = [
    path('submit/', CodeSubmitView.as_view(), name='code-submit'),
    path('interview/<str:interview_id>/results/', CodeResultsView.as_view(), name='code-results'),
]
