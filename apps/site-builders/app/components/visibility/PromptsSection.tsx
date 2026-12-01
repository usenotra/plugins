import { useEffect, useRef } from "react";
import { useFetcher } from "react-router";
import type { PromptsSectionProps, VisibilityActionResult } from "../../types/visibility";
import { formatNumber } from "../../utils/format";
import { Badge, Banner, Button, Section, TextArea } from "../ui";
import { PromptActions } from "./PromptActions";
import { VisibilityActionButton } from "./VisibilityActionButton";

export function PromptsSection({ prompts, answersComplete, suggestions, fetcher }: PromptsSectionProps) {
  const addPrompts = useFetcher<VisibilityActionResult>();
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (addPrompts.data?.kind === "done") {
      form.current?.reset();
    }
  }, [addPrompts.data]);

  return (
    <>
      <Section title={`Prompts (${prompts.length})`}>
        {answersComplete ? null : (
          <Banner tone="warning">
            Some answers couldn't be loaded. Prompts without answers here may still have them in Notra.
          </Banner>
        )}
        {prompts.length > 0 ? (
          <table className="table">
            <thead>
              <tr>
                <th>Prompt</th>
                <th>Latest answers</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {prompts.map((prompt) => (
                <tr key={prompt.id}>
                  <td>
                    <div>{prompt.prompt}</div>
                    {prompt.auto ? <div className="muted">Added by Notra from your brand</div> : null}
                  </td>
                  <td>
                    <div className="row">
                      {prompt.enabled ? null : <Badge tone="neutral">Paused</Badge>}
                      {prompt.answers.length === 0 ? (
                        <span className="muted">{answersComplete ? "Not asked yet" : "No answer loaded"}</span>
                      ) : null}
                      {prompt.answers.map((answer) => (
                        <Badge key={answer.engine} tone={answer.tone}>
                          {answer.label}
                        </Badge>
                      ))}
                    </div>
                  </td>
                  <td>
                    <PromptActions prompt={prompt} fetcher={fetcher} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
        {addPrompts.data?.kind === "error" ? <Banner tone="critical">{addPrompts.data.error}</Banner> : null}
        {addPrompts.data?.kind === "done" ? <Banner tone="success">{addPrompts.data.notice}</Banner> : null}
        <addPrompts.Form method="post" ref={form} className="stack">
          <input type="hidden" name="intent" value="add-prompts" />
          <TextArea
            label="Add prompts"
            name="prompts"
            rows={3}
            hint="One question per line, written the way someone would ask an assistant."
            placeholder="Which agencies build Webflow sites for SaaS companies?"
          />
          <div className="row">
            <Button type="submit" loading={addPrompts.state !== "idle"}>
              Add prompts
            </Button>
          </div>
        </addPrompts.Form>
      </Section>

      {suggestions.length > 0 ? (
        <Section title="Suggested from your search queries">
          <table className="table">
            <thead>
              <tr>
                <th>Prompt</th>
                <th className="numeric">Search clicks</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {suggestions.map((suggestion) => (
                <tr key={suggestion.id}>
                  <td>{suggestion.prompt}</td>
                  <td className="numeric">{formatNumber(suggestion.searchClicks)}</td>
                  <td>
                    <div className="row">
                      <VisibilityActionButton
                        command={{ intent: "accept-suggestion", suggestionId: suggestion.id }}
                        fetcher={fetcher}
                      >
                        Track
                      </VisibilityActionButton>
                      <VisibilityActionButton
                        variant="tertiary"
                        command={{ intent: "dismiss-suggestion", suggestionId: suggestion.id }}
                        fetcher={fetcher}
                      >
                        Dismiss
                      </VisibilityActionButton>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>
      ) : null}
    </>
  );
}
