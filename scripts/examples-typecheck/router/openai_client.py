import os

from openai import OpenAI

client = OpenAI(
    base_url="https://router.tangle.tools/v1",
    api_key=os.environ["TANGLE_API_KEY"],
)

reply = client.chat.completions.create(
    model="google/gemini-4-argon",
    messages=[
        {"role": "system", "content": "Reply with only the order ID."},
        {"role": "user", "content": "Order TR-48213 arrived with a cracked lid."},
    ],
)

print(reply.choices[0].message.content)
