"""Run from the spacemind-ai project folder to reconnect animated chat replies."""
from pathlib import Path
import os
import re
import shutil
import subprocess
import sys
import tempfile

SCRIPT = Path("static/script.js")
REPLY = re.compile(r"""(?m)^(?P<indent>[ \t]*)addMessage\(\s*data\.reply\s*,\s*(["'])ai\2\s*\)\s*;?[ \t]*(?=\n|$)""")
ANIMATED = re.compile(r"\bawait\s+animateAIReply\(\s*data\.reply\s*\)")
SUBMIT = re.compile(r"(?m)^//[ \t]*Handle chat submission[^\n]*$")


def git(*args):
    return subprocess.run(["git", *args], capture_output=True, check=True).stdout


def functions(source, name):
    # The project's top-level named functions have an unindented closing brace.
    declaration = rf"(?m)^(?:async[ \t]+)?function[ \t]+{name}[ \t]*\("
    matches = []
    for start in re.finditer(declaration, source):
        end = re.search(r"(?m)^\}[ \t]*;?[ \t]*(?=\n|$)", source[start.end():])
        if end is None:
            raise ValueError(f"Could not locate the end of {name}().")
        matches.append((start.start(), start.end() + end.end()))
    return matches


def part(source, span):
    return source[span[0]:span[1]]


def splice(source, span, replacement):
    return source[:span[0]] + replacement + source[span[1]:]


def repair(source, original):
    if len(functions(source, "animateAIReply")) != 1:
        raise ValueError("Expected exactly one animateAIReply() in the saved file.")
    if len(functions(source, "addCopyButton")) != 1:
        raise ValueError("Expected exactly one addCopyButton() in the saved file.")

    bubbles = functions(source, "addMessage")
    if len(bubbles) == 2:
        old = functions(original, "addMessage")
        copies = [b for b in bubbles if len(old) == 1 and
                  part(source, b) == part(original, old[0])]
        if len(copies) != 1:
            raise ValueError("Found two addMessage() functions with unrecognized edits.")
        source = splice(source, copies[0], "")
    elif len(bubbles) != 1:
        raise ValueError("Could not identify a single message renderer.")

    handlers = functions(source, "sendMessage")
    restored = not handlers
    if restored:
        if re.search(r"\b(?:const|let|var|function)\s+sendMessage\b", source):
            raise ValueError("Found another form of sendMessage() in your file.")
        saved = functions(original, "sendMessage")
        markers = list(SUBMIT.finditer(source))
        if len(saved) != 1 or len(markers) != 1:
            raise ValueError("Could not match the Git function and the chat submission section.")
        handler = part(original, saved[0])
        span = (markers[0].start(), markers[0].start())
    elif len(handlers) == 1:
        span = handlers[0]
        handler = part(source, span)
    else:
        raise ValueError("Found more than one sendMessage() function.")

    if not re.match(r"async\s+function", handler) or not re.search(r"\bfetch\s*\(", handler):
        raise ValueError("The chat function differs from the expected Flask request.")
    if len(REPLY.findall(handler)) == 1 and not ANIMATED.search(handler):
        handler = REPLY.sub(r"\g<indent>await animateAIReply(data.reply);", handler)
    elif REPLY.search(handler) or len(ANIMATED.findall(handler)) != 1:
        raise ValueError("Could not identify a unique successful AI reply in sendMessage().")

    # Suppress the Copy button on the temporary loading indicator.
    loading = r"""(\bconst\s+loading\s*=\s*addMessage\(\s*["'][^"'\n]*["']\s*,\s*["']ai["'])(\s*\))"""
    handler = re.sub(loading, r"\1, true\2", handler)
    return splice(source, span, handler + ("\n\n" if restored else "")), restored


def main():
    if not SCRIPT.is_file():
        raise ValueError("Open PowerShell in the spacemind-ai folder and run this again.")
    before = SCRIPT.read_bytes()
    text = before.decode("utf-8-sig").replace("\r\n", "\n")
    original = git("show", "HEAD:./static/script.js").decode("utf-8-sig").replace("\r\n", "\n")
    updated, restored = repair(text, original)
    if updated == text:
        print("Already connected. Refresh the browser and test a question.")
        return

    if shutil.which("node"):
        check = subprocess.run(["node", "--check", "-"], input=updated.encode("utf-8"),
                               capture_output=True)
        if check.returncode:
            raise ValueError("JavaScript syntax check failed. " +
                             check.stderr.decode("utf-8", "replace").strip())

    ending = "\r\n" if b"\r\n" in before else "\n"
    encoding = "utf-8-sig" if before.startswith(b"\xef\xbb\xbf") else "utf-8"
    after = updated.replace("\n", ending).encode(encoding)
    git_dir = Path(os.fsdecode(git("rev-parse", "--absolute-git-dir").strip()))
    if SCRIPT.read_bytes() != before:
        raise ValueError("The file changed during the check. Save it, then run this again.")
    with tempfile.NamedTemporaryFile(dir=git_dir, prefix="spacemind-chat-backup-",
                                     suffix=".js", delete=False) as backup:
        backup.write(before)
    print("Original file backed up at", backup.name)
    with tempfile.NamedTemporaryFile(dir=SCRIPT.parent, delete=False) as output:
        temporary = Path(output.name)
    try:
        temporary.write_bytes(after)
        shutil.copymode(SCRIPT, temporary)
        os.replace(temporary, SCRIPT)
    finally:
        temporary.unlink(missing_ok=True)
    print("Restored sendMessage() from Git and connected the animation." if restored
          else "Connected the animation using your existing sendMessage().")


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, subprocess.CalledProcessError) as error:
        sys.exit(f"Stopped without updating static/script.js. {error}")
