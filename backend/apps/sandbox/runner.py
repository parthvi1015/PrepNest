"""
Sandbox Code Execution Engine.
Supports Docker container execution with Subprocess fallback (Python).
"""
import os
import sys
import tempfile
import subprocess
import time
import json
import logging

logger = logging.getLogger(__name__)

DOCKER_AVAILABLE = None

def check_docker_available() -> bool:
    """Check if Docker CLI is responsive."""
    global DOCKER_AVAILABLE
    if DOCKER_AVAILABLE is not None:
        return DOCKER_AVAILABLE
    try:
        res = subprocess.run(["docker", "info"], capture_output=True, timeout=3)
        DOCKER_AVAILABLE = (res.returncode == 0)
    except Exception:
        DOCKER_AVAILABLE = False
    return DOCKER_AVAILABLE


def execute_code_docker(code_payload: str, language: str, test_cases: list) -> dict:
    """
    Runs user code inside an ephemeral, non-networked Docker container with resource caps.
    Currently configured for Python.
    """
    image_map = {
        "python": "python:3.12-slim"
    }
    image = image_map.get(language, "python:3.12-slim")

    results = []
    total_passed = 0
    start_total_time = time.time()

    with tempfile.TemporaryDirectory() as temp_dir:
        # Save code file
        filename = "solution.py"
        code_path = os.path.join(temp_dir, filename)
        with open(code_path, "w", encoding="utf-8") as f:
            f.write(code_payload)

        for case in test_cases:
            inp = case.get("input", "")
            expected = case.get("expected_output", "").strip()

            inp_path = os.path.join(temp_dir, "input.txt")
            with open(inp_path, "w", encoding="utf-8") as f:
                f.write(inp)

            # Docker command line:
            # - --rm: delete container on exit
            # - --network none: no internet access
            # - -m 128m: 128MB RAM limit
            # - --cpus=0.5: CPU limit
            cmd = [
                "docker", "run", "--rm",
                "--network", "none",
                "-m", "128m",
                "--cpus", "0.5",
                "-v", f"{temp_dir}:/app:ro",
                "-w", "/app",
                image,
                "sh", "-c", f"python solution.py < input.txt"
            ]

            try:
                t0 = time.time()
                proc = subprocess.run(cmd, capture_output=True, text=True, timeout=5)
                exec_duration = (time.time() - t0) * 1000

                actual = proc.stdout.strip()
                err_output = proc.stderr.strip()

                if proc.returncode != 0:
                    actual = f"Runtime Error:\n{err_output}"
                    passed = False
                else:
                    passed = (actual == expected)

            except subprocess.TimeoutExpired:
                actual = "Time Limit Exceeded (Timeout > 5s)"
                passed = False

            if passed:
                total_passed += 1

            results.append({
                "input": inp,
                "expected_output": expected,
                "actual_output": actual,
                "passed": passed
            })

    total_duration_ms = round((time.time() - start_total_time) * 1000, 2)

    return {
        "test_case_results": results,
        "total_passed": total_passed,
        "total_cases": len(test_cases),
        "execution_time_ms": total_duration_ms
    }


def execute_code_subprocess(code_payload: str, language: str, test_cases: list) -> dict:
    """
    Subprocess fallback execution for Python when Docker is unavailable.
    """
    if language != "python":
        return {
            "test_case_results": [],
            "total_passed": 0,
            "total_cases": len(test_cases),
            "execution_time_ms": 0.0,
            "error": f"Language {language} requires Docker environment."
        }

    results = []
    total_passed = 0
    start_total_time = time.time()

    with tempfile.TemporaryDirectory() as temp_dir:
        code_path = os.path.join(temp_dir, "solution.py")
        with open(code_path, "w", encoding="utf-8") as f:
            f.write(code_payload)

        for case in test_cases:
            inp = case.get("input", "")
            expected = case.get("expected_output", "").strip()

            try:
                t0 = time.time()
                proc = subprocess.run(
                    [sys.executable, code_path],
                    input=inp,
                    capture_output=True,
                    text=True,
                    timeout=5,
                    cwd=temp_dir
                )
                exec_duration = (time.time() - t0) * 1000

                actual = proc.stdout.strip()
                err_output = proc.stderr.strip()

                if proc.returncode != 0:
                    actual = f"Runtime Error:\n{err_output}"
                    passed = False
                else:
                    passed = (actual == expected)

            except subprocess.TimeoutExpired:
                actual = "Time Limit Exceeded (> 5s)"
                passed = False
            except Exception as e:
                actual = f"Execution Error: {str(e)}"
                passed = False

            if passed:
                total_passed += 1

            results.append({
                "input": inp,
                "expected_output": expected,
                "actual_output": actual,
                "passed": passed
            })

    total_duration_ms = round((time.time() - start_total_time) * 1000, 2)

    return {
        "test_case_results": results,
        "total_passed": total_passed,
        "total_cases": len(test_cases),
        "execution_time_ms": total_duration_ms
    }


def execute_code(code_payload: str, language: str, test_cases: list) -> dict:
    """
    Main entrypoint for sandboxed code execution.
    Chooses Docker if available, otherwise uses subprocess fallback.
    """
    if check_docker_available():
        return execute_code_docker(code_payload, language, test_cases)
    else:
        logger.info("Docker unavailable; using subprocess fallback for Python code runner.")
        return execute_code_subprocess(code_payload, language, test_cases)
