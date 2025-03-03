import os
import requests
from flask import Flask, request, render_template
from bs4 import BeautifulSoup
import getpass
from langchain_google_genai import ChatGoogleGenerativeAI

app = Flask(__name__)


GOOGLE_API_KEY="AIzaSyDwvaA8e3JfbehT-GDRAzlXKSv2MdXeVFw"
os.environ["GOOGLE_API_KEY"] = GOOGLE_API_KEY


# Initialize the ChatGoogleGenerativeAI model.
llm = ChatGoogleGenerativeAI(
    model="gemini-1.5-pro",
    temperature=0,
    max_tokens=None,
    timeout=None,
    max_retries=2,
)

def fetch_text_from_url(url):
    """
    Fetch and extract text from a given URL.
    If the URL returns HTML, this function extracts visible text using BeautifulSoup.
    """
    response = requests.get(url)
    response.raise_for_status()
    content_type = response.headers.get("Content-Type", "")
    if "text/html" in content_type:
        soup = BeautifulSoup(response.text, "html.parser")
        # Remove script and style elements
        for script in soup(["script", "style"]):
            script.extract()
        return soup.get_text(separator="\n", strip=True)
    else:
        return response.text

@app.route("/", methods=["GET", "POST"])
def index():
    result = None
    if request.method == "POST":
        user_input = request.form.get("user_input", "").strip()

        # Determine if the input is a URL or raw text.
        if user_input.startswith("http://") or user_input.startswith("https://"):
            try:
                text = fetch_text_from_url(user_input)
            except Exception as e:
                result = f"<div class='error'>Error fetching text from URL: {e}</div>"
                return render_template("index.html", result=result)
        else:
            text = user_input

        # Prepare the messages for the LLM.
        messages = [
            (
                "system",
                "Analyze and summarize the following terms and conditions in two sections and output your result as HTML. "
                "Section 1: A concise overall summary. "
                "Section 2: A detailed privacy assessment including a privacy rating (1-10) and a bullet list of specific permissions or data accesses "
                "(e.g., camera, media, location, contacts, etc.). "
                "Return your output as valid HTML elements (e.g., <div>, <h1>, <ul>, <li>, etc.) with appropriate CSS classes so the design can be styled beautifully.",
            ),
            ("human", f"{text}\n\nSummary and Privacy Assessment:"),
        ]

        try:
            ai_msg = llm.invoke(messages)
            result = ai_msg.content
            result = result.replace("```html","").replace("```","")
        except Exception as e:
            result = f"<div class='error'>Error processing the request: {e}</div>"

    return render_template("index.html", result=result)

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 8080))
    app.run(host="0.0.0.0", port=port)
