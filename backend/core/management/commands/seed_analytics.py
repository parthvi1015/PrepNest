"""
Management command to seed Learning Resources, Evaluation Answers, and Analytics Snapshots
for Phase 6 testing.
Usage: python manage.py seed_analytics
"""
import os
import json
import hashlib
from datetime import datetime
from django.core.management.base import BaseCommand
from django.contrib.auth.hashers import make_password

from apps.authentication.models import User
from apps.interview.models import Interview
from apps.evaluation.models import Answer
from apps.analytics.models import LearningResource, SkillGapReport, AnalyticsSnapshot


class Command(BaseCommand):
    help = 'Seeds database with Learning Resources, sample evaluation Answers, and Analytics snapshots.'

    def handle(self, *args, **kwargs):
        self.stdout.write("Starting Phase 6 analytics seeding...")
        base_dir = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(__file__))))

        # 1. Seed Learning Resources
        resources_path = os.path.join(base_dir, 'fixtures/learning_resources.json')
        if os.path.exists(resources_path):
            with open(resources_path, 'r') as f:
                resources_data = json.load(f)
            
            inserted_res = 0
            for r_item in resources_data:
                existing = LearningResource.objects(title=r_item['title']).first()
                if not existing:
                    lr = LearningResource(
                        title=r_item['title'],
                        url=r_item['url'],
                        description=r_item.get('description', ''),
                        skill_tags=r_item.get('skill_tags', []),
                        resource_type=r_item.get('resource_type', 'article'),
                        difficulty=r_item.get('difficulty', 'intermediate'),
                        platform=r_item.get('platform', 'Web')
                    )
                    lr.save()
                    inserted_res += 1
            self.stdout.write(self.style.SUCCESS(f"Successfully seeded {inserted_res} LearningResources."))

        # 2. Ensure Seed Users Exist
        users_path = os.path.join(base_dir, 'fixtures/base_users.json')
        user_map = {}

        if os.path.exists(users_path):
            with open(users_path, 'r') as f:
                u_data = json.load(f)
            for u in u_data:
                email = u['email']
                usr = User.objects(email=email).first()
                if not usr:
                    usr = User(
                        email=email,
                        password_hash=hashlib.sha256(u.get('password', 'Password@123').encode()).hexdigest(),
                        full_name=u.get('full_name', 'Test User'),
                        role=u.get('role', 'student'),
                        target_job=u.get('target_job', 'Software Engineer'),
                        target_company=u.get('target_company', 'TechCorp'),
                        is_verified=True
                    )
                    usr.save()
                user_map[email] = usr

        # 3. Create Sample Interviews & Answers
        evals_path = os.path.join(base_dir, 'fixtures/sample_evaluations.json')
        if os.path.exists(evals_path):
            with open(evals_path, 'r') as f:
                evals_data = json.load(f)

            # Create an interview session per user
            interview_map = {}
            for email, usr in user_map.items():
                itv = Interview.objects(user_id=usr, interview_type='text').first()
                if not itv:
                    itv = Interview(
                        user_id=usr,
                        interview_type='text',
                        company_target=usr.target_company or 'Google',
                        role_target=usr.target_job or 'Software Engineer',
                        difficulty='medium',
                        status='completed',
                        questions=[],
                        started_at=datetime.utcnow(),
                        completed_at=datetime.utcnow()
                    )
                    itv.save()
                interview_map[email] = itv

            inserted_answers = 0
            for idx, rec in enumerate(evals_data):
                email = rec.get('user_email', 'alice@example.com')
                usr = user_map.get(email)
                if not usr:
                    continue
                itv = interview_map.get(email)

                # Check if answer already exists
                q_text = rec.get('question_text')
                existing_ans = Answer.objects(user_id=usr, question_text=q_text).first()
                if not existing_ans:
                    qual = rec.get('gemini_qualitative_scores', {})
                    ans = Answer(
                        interview_id=itv,
                        user_id=usr,
                        question_text=q_text,
                        question_index=idx,
                        user_response=rec.get('user_response', ''),
                        gemini_qualitative_scores=qual,
                        ml_final_score=rec.get('ml_final_score', 75.0),
                        feedback=rec.get('feedback', ''),
                        response_duration_seconds=rec.get('response_duration_seconds', 45.0)
                    )
                    ans.save()
                    inserted_answers += 1

            self.stdout.write(self.style.SUCCESS(f"Successfully seeded {inserted_answers} Answer evaluations."))

        self.stdout.write(self.style.SUCCESS("Analytics seeding completed successfully!"))
