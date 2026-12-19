import { NextResponse } from "next/server";

export interface MeetingSynthesisResult {
  title: string;
  summary: string;
  decisions: string[];
  actionItems: Array<{
    task: string;
    owner: string;
    priority: "High" | "Medium" | "Low";
    status: "Todo" | "In Progress" | "Done";
  }>;
  stickyClusters: Array<{
    theme: string;
    color: string;
    notes: string[];
  }>;
  mermaidFlow: string;
}

function buildDeterministicFallback(
  transcript: string,
  meetingTitle: string
): MeetingSynthesisResult {
  const sentences = transcript
    .split(/(?:\r?\n|[.!?])+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 6);

  const decisions = sentences
    .filter((s) => /decid|agree|approv|ship|launch|use|choose|sepakat|putus/i.test(s))
    .slice(0, 4);

  const actionLines = sentences
    .filter((s) => /will|todo|need to|action|assign|build|fix|create|follow up|buat|kerjakan/i.test(s))
    .slice(0, 5);

  const fallbackActions = (actionLines.length > 0 ? actionLines : sentences.slice(0, 4)).map(
    (line, idx) => ({
      task: line.slice(0, 110),
      owner: idx % 2 === 0 ? "Product Lead" : "Engineering",
      priority: (idx < 2 ? "High" : "Medium") as "High" | "Medium" | "Low",
      status: "Todo" as const,
    })
  );

  const keyPoints = sentences.slice(0, 6);

  return {
    title: meetingTitle || "Meeting Synthesis",
    summary:
      sentences.slice(0, 2).join(". ") ||
      "Key meeting takeaways synthesized into decisions, tasks, and workflow steps.",
    decisions:
      decisions.length > 0
        ? decisions
        : ["Align on core priorities before next sprint kickoff."],
    actionItems:
      fallbackActions.length > 0
        ? fallbackActions
        : [
            {
              task: "Review synthesized board with team",
              owner: "Team",
              priority: "High",
              status: "Todo",
            },
          ],
    stickyClusters: [
      {
        theme: "Key Insights",
        color: "#fff9b1",
        notes: keyPoints.slice(0, 3).length > 0 ? keyPoints.slice(0, 3) : ["Capture user feedback", "Refine milestone scope"],
      },
      {
        theme: "Risks & Questions",
        color: "#ffd6e0",
        notes: keyPoints.slice(3, 6).length > 0 ? keyPoints.slice(3, 6) : ["Verify timeline dependencies", "Confirm owner bandwidth"],
      },
    ],
    mermaidFlow: `flowchart LR
  n1(["Meeting Goals"]):::terminator
  n2["Key Decisions"]:::general
  n3["Action Items"]:::general
  n4(["Follow-Up Review"]):::terminator
  n1 --> n2
  n2 --> n3
  n3 --> n4`,
  };
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      transcript?: string;
      meetingTitle?: string;
      goal?: string;
    };

    const transcript = (body.transcript ?? "").trim();
    const meetingTitle = (body.meetingTitle ?? "").trim() || "Meeting Notes";
    const goal = (body.goal ?? "").trim();

    if (transcript.length < 10) {
      return NextResponse.json(
        { error: "Please provide at least a short meeting transcript or notes." },
        { status: 400 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json({
        result: buildDeterministicFallback(transcript, meetingTitle),
        source: "fallback",
      });
    }

    const prompt = `You are Memo AI Meeting-to-Board Synthesizer.
Analyze the following meeting transcript/notes and extract structured visual whiteboard artifacts in strict JSON (NO markdown code fences, pure JSON only).

Meeting Title: ${meetingTitle}
${goal ? `Focus Goal: ${goal}\n` : ""}
Transcript:
"""
${transcript.slice(0, 14000)}
"""

Return exact JSON schema:
{
  "title": "Short meeting title",
  "summary": "2-3 sentence executive summary in the same language as the transcript",
  "decisions": ["Decision 1", "Decision 2"],
  "actionItems": [
    { "task": "Concrete action item", "owner": "Person or team name", "priority": "High" | "Medium" | "Low", "status": "Todo" | "In Progress" | "Done" }
  ],
  "stickyClusters": [
    { "theme": "Cluster title (e.g. Ideas, Pain Points, Risks)", "color": "#fff9b1" | "#c9f7d5" | "#d8e8ff" | "#ffd6e0", "notes": ["Short sticky note 1", "Short sticky note 2"] }
  ],
  "mermaidFlow": "Valid Mermaid flowchart TD or LR capturing the main workflow/next steps discussed (4-7 nodes)"
}`;

    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.3,
            responseMimeType: "application/json",
          },
        }),
      }
    );

    if (!geminiRes.ok) {
      return NextResponse.json({
        result: buildDeterministicFallback(transcript, meetingTitle),
        source: "fallback",
      });
    }

    const data = (await geminiRes.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const rawText =
      data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ??
      "";

    const cleaned = rawText
      .trim()
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "");

    const parsed = JSON.parse(cleaned) as Partial<MeetingSynthesisResult>;
    const fallback = buildDeterministicFallback(transcript, meetingTitle);

    const result: MeetingSynthesisResult = {
      title: parsed.title?.trim() || fallback.title,
      summary: parsed.summary?.trim() || fallback.summary,
      decisions:
        Array.isArray(parsed.decisions) && parsed.decisions.length > 0
          ? parsed.decisions.slice(0, 6).map(String)
          : fallback.decisions,
      actionItems:
        Array.isArray(parsed.actionItems) && parsed.actionItems.length > 0
          ? parsed.actionItems.slice(0, 8).map((a) => ({
              task: String(a.task || "Follow-up task"),
              owner: String(a.owner || "Team"),
              priority:
                a.priority === "High" || a.priority === "Low"
                  ? a.priority
                  : "Medium",
              status:
                a.status === "In Progress" || a.status === "Done"
                  ? a.status
                  : "Todo",
            }))
          : fallback.actionItems,
      stickyClusters:
        Array.isArray(parsed.stickyClusters) && parsed.stickyClusters.length > 0
          ? parsed.stickyClusters.slice(0, 4).map((cl) => ({
              theme: String(cl.theme || "Cluster"),
              color: String(cl.color || "#fff9b1"),
              notes: Array.isArray(cl.notes)
                ? cl.notes.slice(0, 5).map(String)
                : [],
            }))
          : fallback.stickyClusters,
      mermaidFlow:
        typeof parsed.mermaidFlow === "string" &&
        parsed.mermaidFlow.trim().length > 10
          ? parsed.mermaidFlow.trim()
          : fallback.mermaidFlow,
    };

    return NextResponse.json({ result, source: "gemini" });
  } catch {
    return NextResponse.json(
      { error: "Failed to synthesize meeting transcript." },
      { status: 500 }
    );
  }
}
