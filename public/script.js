const form = document.querySelector("#claim-form");
const nameSelect = document.querySelector("#name");
const status = document.querySelector("#status");
const submit = document.querySelector("#submit");

function setStatus(message, kind) {
  status.textContent = message;
  status.className = `status${kind ? ` ${kind}` : ""}`;
}

async function loadMembers() {
  const response = await fetch("/api/members");
  if (!response.ok) {
    throw new Error("Could not load the names");
  }
  const data = await response.json();
  for (const name of data.members) {
    const option = document.createElement("option");
    option.value = name;
    option.textContent = name;
    nameSelect.append(option);
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const payload = {
    name: nameSelect.value,
    email: document.querySelector("#email").value,
    company: form.company.value,
  };

  submit.disabled = true;
  setStatus("Sending your match…");

  try {
    const response = await fetch("/api/claim", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await response.json().catch(() => ({}));
    setStatus(data.message || "Something went wrong. Try again.", data.ok ? "good" : "bad");
  } catch {
    setStatus("The request did not go through. Check that the site is running, then try again.", "bad");
  } finally {
    submit.disabled = false;
  }
});

loadMembers().catch(() => {
  setStatus("The name list did not load. Refresh the page.", "bad");
});
