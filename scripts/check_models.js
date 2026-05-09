
import fetch from 'node-fetch';

async function listFreeModels() {
  const response = await fetch("https://openrouter.ai/api/v1/models");
  const data = await response.json();
  const freeModels = data.data.filter(m => m.pricing.prompt === "0" && m.pricing.completion === "0");
  console.log(JSON.stringify(freeModels.map(m => m.id), null, 2));
}

listFreeModels();
