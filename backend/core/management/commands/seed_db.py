"""
Management command: seed_db
Usage: python manage.py seed_db [--clear]

Reads all fixture JSON files and bulk-inserts them into MongoDB collections.
Pass --clear to drop existing documents before seeding.
"""
import json
import hashlib
from pathlib import Path
from datetime import datetime

from django.core.management.base import BaseCommand

FIXTURES_DIR = Path(__file__).resolve().parent.parent.parent.parent / 'fixtures'


def hash_password(password: str) -> str:
    return hashlib.sha256(password.encode()).hexdigest()


class Command(BaseCommand):
    help = "Seed MongoDB with fixture data for all collections."

    def add_arguments(self, parser):
        parser.add_argument(
            '--clear',
            action='store_true',
            help='Drop all existing documents before seeding.',
        )

    def handle(self, *args, **options):
        from apps.authentication.models import User, OTPRecord, RefreshToken
        from apps.resume.models import Resume
        from apps.interview.models import Interview
        from apps.evaluation.models import Answer
        from apps.analytics.models import LearningResource

        if options['clear']:
            self.stdout.write("Clearing existing data...")
            User.drop_collection()
            OTPRecord.drop_collection()
            RefreshToken.drop_collection()
            Resume.drop_collection()
            Interview.drop_collection()
            Answer.drop_collection()
            LearningResource.drop_collection()
            self.stdout.write(self.style.WARNING("All collections cleared."))

        # ---------------------------------------------------------------
        # 1. Users
        # ---------------------------------------------------------------
        users_file = FIXTURES_DIR / 'base_users.json'
        users_data = json.loads(users_file.read_text())
        user_map = {}  # email -> User document

        for u in users_data:
            if User.objects(email=u['email']).first():
                self.stdout.write(f"  [skip] User {u['email']} already exists.")
                user_map[u['email']] = User.objects.get(email=u['email'])
                continue
            user = User(
                email=u['email'],
                password_hash=hash_password(u['password']),
                full_name=u['full_name'],
                role=u['role'],
                target_job=u.get('target_job'),
                target_company=u.get('target_company'),
                is_verified=True,  # Pre-verified for seed data
            )
            user.save()
            user_map[u['email']] = user
            self.stdout.write(f"  [ok]   Created user: {u['email']} ({u['role']})")

        self.stdout.write(self.style.SUCCESS(f"Users: {len(users_data)} processed."))

        # ---------------------------------------------------------------
        # 2. Resumes
        # ---------------------------------------------------------------
        resumes_file = FIXTURES_DIR / 'sample_resumes.json'
        resumes_data = json.loads(resumes_file.read_text())
        resume_count = 0

        for r in resumes_data:
            user = user_map.get(r['user_email'])
            if not user:
                self.stdout.write(self.style.WARNING(f"  [warn] Unknown user {r['user_email']}, skipping resume."))
                continue
            job_desc = f"Target Job: {r.get('target_job', '')} at {r.get('target_company', '')}"
            resume = Resume(
                user_id=user,
                file_path=r['file_path'],
                file_name=r['file_name'],
                file_type=r.get('file_type', 'pdf'),
                raw_text=r.get('raw_text', ''),
                job_description=job_desc,
                parsed_data=r.get('parsed_data', {}),
                ats_score=r.get('ats_score'),
                ats_category=r.get('ats_category'),
                missing_skills=r.get('missing_skills', []),
                grammar_score=r.get('grammar_score'),
            )
            resume.save()
            resume_count += 1

        self.stdout.write(self.style.SUCCESS(f"Resumes: {resume_count} created."))

        # ---------------------------------------------------------------
        # 3. Interviews
        # ---------------------------------------------------------------
        interviews_file = FIXTURES_DIR / 'interview_questions.json'
        interviews_data = json.loads(interviews_file.read_text())
        interview_map = {}  # index -> Interview document
        interview_count = 0

        for idx, i in enumerate(interviews_data):
            user = user_map.get(i['user_email'])
            if not user:
                self.stdout.write(self.style.WARNING(f"  [warn] Unknown user {i['user_email']}, skipping interview."))
                continue
            interview = Interview(
                user_id=user,
                interview_type=i['interview_type'],
                company_target=i.get('company_target'),
                role_target=i.get('role_target'),
                difficulty=i.get('difficulty', 'medium'),
                status=i.get('status', 'completed'),
                questions=i.get('questions', []),
            )
            interview.save()
            interview_map[idx] = interview
            interview_count += 1

        self.stdout.write(self.style.SUCCESS(f"Interviews: {interview_count} created."))

        # ---------------------------------------------------------------
        # 4. Evaluations / Answers
        # ---------------------------------------------------------------
        evals_file = FIXTURES_DIR / 'sample_evaluations.json'
        evals_data = json.loads(evals_file.read_text())
        eval_count = 0

        # Use first interview for each user as a reference
        user_to_interview = {}
        for idx, i_data in enumerate(interviews_data):
            email = i_data['user_email']
            if email not in user_to_interview and idx in interview_map:
                user_to_interview[email] = interview_map[idx]

        for e in evals_data:
            user = user_map.get(e['user_email'])
            if not user:
                continue
            interview = user_to_interview.get(e['user_email'])
            if not interview:
                # Create a minimal interview record for this evaluation
                interview = Interview(
                    user_id=user,
                    interview_type="text",
                    status="completed",
                )
                interview.save()
                user_to_interview[e['user_email']] = interview

            answer = Answer(
                interview_id=interview,
                user_id=user,
                question_text=e['question_text'],
                user_response=e.get('user_response', ''),
                gemini_qualitative_scores=e.get('gemini_qualitative_scores', {}),
                ml_final_score=e.get('ml_final_score'),
                feedback=e.get('feedback', ''),
                response_duration_seconds=e.get('response_duration_seconds'),
            )
            answer.save()
            eval_count += 1

        self.stdout.write(self.style.SUCCESS(f"Answers: {eval_count} created."))

        # ---------------------------------------------------------------
        # 5. Learning Resources
        # ---------------------------------------------------------------
        resources_file = FIXTURES_DIR / 'learning_resources.json'
        resources_data = json.loads(resources_file.read_text())
        resource_count = 0

        for r in resources_data:
            resource = LearningResource(
                title=r['title'],
                url=r['url'],
                description=r.get('description', ''),
                skill_tags=r.get('skill_tags', []),
                resource_type=r.get('resource_type'),
                difficulty=r.get('difficulty'),
                platform=r.get('platform', ''),
            )
            resource.save()
            resource_count += 1

        self.stdout.write(self.style.SUCCESS(f"Learning Resources: {resource_count} created."))

        self.stdout.write(
            self.style.SUCCESS(
                "\n✅ Database seeded successfully!\n"
                f"   Users: {len(users_data)} | Resumes: {resume_count} | "
                f"Interviews: {interview_count} | Answers: {eval_count} | "
                f"Resources: {resource_count}"
            )
        )
