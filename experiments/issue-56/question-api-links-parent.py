"""Finite actual-parent comparison; always restore this task's source changes."""
import pathlib
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
PARENT = "d34db92c18886e741c91af906d2d2a975c0c14c6"
FILES = [
    "js/src/automation/planning-store.js",
    "js/src/automation/question-chat-turn.js",
    "js/src/automation/question-store.js",
    "js/src/sources/telegram.js",
    "js/src/cli/automation-commands.js",
]
kind = "api"
if "--email" in sys.argv:
    kind = "email"
    PARENT = "7ba65f1e1f511aa307a2765f7c296a3e88cdf851"
    FILES = [f"js/src/sources/{name}.js" for name in [
        "message-text-links", "email-html", "email-mime", "email-records"]]
if "--vk" in sys.argv:
    kind = "vk"
    PARENT = "6d1dcc249d224f9ea8d46d1d98acd7fcc31ff957"
    FILES = [f"js/src/automation/question-{name}.js" for name in [
        "archive", "chat-turn", "context", "learning", "store", "summary-choice"]]
    FILES += ["js/src/replies/history-order.js", "js/src/sources/message-text-links.js"]
if "--meta" in sys.argv:
    kind = "meta"
    PARENT = "b616c88066727b41baaf1363353e01c88eb60941"
    FILES = [f"js/src/sources/{name}.js" for name in [
        "facebook", "message-text-links", "archive/meta-thread"]]
if "--whatsapp" in sys.argv:
    kind = "whatsapp"
    PARENT = "a57f60cdd5d9284716b78f33226ebe0e54af1852"
    FILES = ["js/src/sources/message-text-links.js", "js/src/sources/whatsapp.js"]
if "--hh-assessment" in sys.argv:
    kind = "hh-assessment"
    PARENT = "0abc676757f852786b4886db0b22f27134faa799"
    FILES = ["js/src/sources/message-text-links.js", "js/src/sources/hh-messages.js"]
if "--x" in sys.argv:
    kind = "x"
    PARENT = "f53a3303af786931d7bee167b95866f276ea9293"
    FILES = [f"js/src/sources/{name}.js" for name in [
        "message-text-links", "archive/x-dms", "x"]]
if "--linkedin" in sys.argv:
    kind = "linkedin"
    PARENT = "01832a0f0615d7ac8e2a176871203b792f7bbdb4"
    FILES = ["js/src/message-link-targets.js", *[
        f"js/src/sources/{name}.js" for name in [
            "linkedin", "message-text-links", "x-message-links"]]]
stem = "question-hh-assessment" if kind == "hh-assessment" else f"question-{kind}-links"
if "--browser" in sys.argv:
    FILES.append("js/src/web/app.min.js")
saved = {name: (ROOT / name).read_bytes() for name in FILES}
try:
    for name in FILES:
        (ROOT / name).write_bytes(subprocess.check_output(
            ["git", "show", f"{PARENT}:{name}"], cwd=ROOT
        ))
    if "--browser" in sys.argv:
        result = subprocess.run([
            "node", "--max-old-space-size=384",
            f"experiments/issue-56/{stem}-browser.mjs", "--before",
        ], cwd=ROOT, check=False)
        if result.returncode:
            raise SystemExit(result.returncode)
    else:
        result = subprocess.run([
            "node", "--max-old-space-size=384", "--test", "--test-concurrency=1",
            f"js/tests/{stem}.test.js",
            *(["js/tests/question-message-time.test.js"] if kind == "vk" else []),
        ], cwd=ROOT, check=False)
        if result.returncode != 1:
            raise AssertionError("The parent regression checks must fail")
finally:
    for name, content in saved.items():
        (ROOT / name).write_bytes(content)
    print("Actual parent source comparison restored every changed source file.")
