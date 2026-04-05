const ML_SERVICE_URL = process.env.ML_SERVICE_URL ?? "http://localhost:8000";

export type TopicRank = {
  topic: string;
  frequency: number;
  score: number;
};

export type GeneratedPlanItem = {
  date: string;
  topic: string;
  hours: number;
};

export async function ingestDocuments(formData: FormData) {
  const response = await fetch(`${ML_SERVICE_URL}/ingest`, {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Ingest failed: ${text}`);
  }

  return (await response.json()) as {
    topic_rankings: TopicRank[];
    study_context: string;
  };
}

export async function generateStudyPlan(input: {
  exam_date: string;
  subject_name: string;
  hours_per_day: number;
  topic_rankings: TopicRank[];
}) {
  const response = await fetch(`${ML_SERVICE_URL}/generate-plan`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Plan generation failed: ${text}`);
  }

  return (await response.json()) as {
    plan_items: GeneratedPlanItem[];
  };
}
