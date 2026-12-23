

import argparse
import base64
import os
import sys
from pathlib import Path

import requests
from dotenv import load_dotenv

API_URL = "https://openrouter.ai/api/v1/images"
PROJECT_ROOT = Path(__file__).resolve().parent.parent
TIMEOUT = 120


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Generate an image via OpenRouter and save it to disk."
    )
    parser.add_argument("--prompt", required=True, help="Text description of the image")
    parser.add_argument(
        "--out",
        required=True,
        help="Output file, relative to the project root (e.g. public/images/hero.png)",
    )
    parser.add_argument("--model", default="google/gemini-3.1-flash-image")
    parser.add_argument("--aspect", default="16:9", help="Aspect ratio (default: 16:9)")
    return parser.parse_args()


def generate_image(
    api_key: str, model: str, prompt: str, aspect_ratio: str
) -> tuple[bytes, float | None]:
    """Return the image bytes and the request cost, if reported."""
    response = requests.post(
        API_URL,
        headers={"Authorization": f"Bearer {api_key}"},
        json={"model": model, "prompt": prompt, "aspect_ratio": aspect_ratio},
        timeout=TIMEOUT,
    )
    if not response.ok:
        sys.exit(f"Error: OpenRouter returned {response.status_code}: {response.text}")

    data = response.json()
    try:
        image = data["data"][0]
    except (KeyError, IndexError):
        sys.exit(f"Error: no image in OpenRouter response: {response.text[:500]}")

    if image.get("b64_json"):
        content = base64.b64decode(image["b64_json"])
    elif image.get("url"):
        download = requests.get(image["url"], timeout=TIMEOUT)
        download.raise_for_status()
        content = download.content
    else:
        sys.exit("Error: OpenRouter response has neither b64_json nor url.")

    return content, (data.get("usage") or {}).get("cost")


def main() -> None:
    args = parse_args()

    load_dotenv(PROJECT_ROOT / ".env")
    api_key = os.getenv("OPENROUTER_API_KEY")
    if not api_key:
        sys.exit(f"Error: OPENROUTER_API_KEY is missing. Add it to {PROJECT_ROOT / '.env'}")

    # An absolute --out path is used as is.
    out_path = PROJECT_ROOT / args.out

    try:
        content, cost = generate_image(api_key, args.model, args.prompt, args.aspect)
    except requests.RequestException as error:
        sys.exit(f"Error: request failed: {error}")

    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_bytes(content)

    message = f"Saved: {out_path}"
    if cost is not None:
        message += f" (cost: ${cost})"
    print(message)


if __name__ == "__main__":
    main()
