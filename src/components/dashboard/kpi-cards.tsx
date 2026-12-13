import type { Kpis } from "@/server/repositories/analytics";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";

const percent = (value: number | null) => (value === null ? "—" : `${value}%`);

export function KpiCards({ kpis }: { kpis: Kpis }) {
  const cards = [
    {
      label: "Conversations",
      value: String(kpis.conversations),
      note: `${kpis.replies} replies from the assistant`,
    },
    {
      label: "Automated answer rate",
      value: percent(kpis.answeredPercent),
      note: "of replies answered from your store data",
    },
    {
      label: "Sent to a person",
      value: String(kpis.escalated),
      note: "conversations with a complaint or a request for a person",
    },
    {
      label: "Unanswered rate",
      value: percent(kpis.unansweredPercent),
      note: `${kpis.unanswered} replies with no answer found`,
    },
  ];
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map(({ label, value, note }) => (
        <Card key={label} className="gap-1 py-4">
          <CardHeader className="px-4">
            <CardDescription>{label}</CardDescription>
          </CardHeader>
          <CardContent className="px-4">
            <p className="text-2xl font-semibold">{value}</p>
            <p className="mt-1 text-xs text-muted-foreground">{note}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
