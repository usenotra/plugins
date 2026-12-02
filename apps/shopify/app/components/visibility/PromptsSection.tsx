import { Fragment, useEffect, useRef } from "react";
import { useFetcher } from "react-router";
import type { PromptsSectionProps, VisibilityActionResult } from "../../types/visibility";
import { plural } from "../../utils/plural";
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
      <s-section heading={`Prompts (${prompts.length})`}>
        <s-stack direction="block" gap="base">
          {answersComplete ? null : (
            <s-banner tone="warning">
              Some answers couldn't be loaded. Prompts without answers here may still have them in Notra.
            </s-banner>
          )}
          {prompts.length > 0 ? (
            <s-table>
              <s-table-header-row>
                <s-table-header listSlot="primary">Prompt</s-table-header>
                <s-table-header>Latest answers</s-table-header>
                <s-table-header>
                  <s-text accessibilityVisibility="exclusive">Actions</s-text>
                </s-table-header>
              </s-table-header-row>
              <s-table-body>
                {prompts.map((prompt) => (
                  <s-table-row key={prompt.id}>
                    <s-table-cell>
                      <s-stack direction="block">
                        <s-text>{prompt.prompt}</s-text>
                        {prompt.auto ? <s-text color="subdued">Added by Notra from your brand</s-text> : null}
                      </s-stack>
                    </s-table-cell>
                    <s-table-cell>
                      <s-stack direction="inline" gap="small-200">
                        {prompt.enabled ? null : <s-badge tone="neutral">Paused</s-badge>}
                        {prompt.answers.length === 0 ? (
                          <s-text color="subdued">{answersComplete ? "Not asked yet" : "No answer loaded"}</s-text>
                        ) : null}
                        {prompt.answers.map((answer) => (
                          <s-badge key={answer.engine} tone={answer.tone}>
                            {answer.label}
                          </s-badge>
                        ))}
                      </s-stack>
                    </s-table-cell>
                    <s-table-cell>
                      <PromptActions prompt={prompt} fetcher={fetcher} />
                    </s-table-cell>
                  </s-table-row>
                ))}
              </s-table-body>
            </s-table>
          ) : null}
          {addPrompts.data?.kind === "error" ? <s-banner tone="critical">{addPrompts.data.error}</s-banner> : null}
          {addPrompts.data?.kind === "done" ? <s-banner tone="success">{addPrompts.data.notice}</s-banner> : null}
          <addPrompts.Form method="post" ref={form}>
            <input type="hidden" name="intent" value="add-prompts" />
            <s-stack direction="block" gap="base">
              <s-text-area
                label="Add prompts"
                name="prompts"
                rows={3}
                details="One question per line, written the way a shopper would ask an assistant."
                placeholder="What are the best merino wool socks for hiking?"
              />
              <s-button type="submit" {...(addPrompts.state !== "idle" ? { loading: true } : {})}>
                Add prompts
              </s-button>
            </s-stack>
          </addPrompts.Form>
        </s-stack>
      </s-section>

      {suggestions.length > 0 ? (
        <s-section heading="Suggested from your search queries">
          <s-stack direction="block" gap="base">
            {suggestions.map((suggestion, index) => (
              <Fragment key={suggestion.id}>
                {index > 0 ? <s-divider /> : null}
                <s-grid gridTemplateColumns="1fr auto" gap="large" alignItems="center">
                  <s-stack direction="block" gap="small-300">
                    <s-text>{suggestion.prompt}</s-text>
                    <s-text color="subdued">{plural(suggestion.searchClicks, "search click", "search clicks")}</s-text>
                  </s-stack>
                  <s-stack direction="inline" gap="small-200" alignItems="center">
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
                  </s-stack>
                </s-grid>
              </Fragment>
            ))}
          </s-stack>
        </s-section>
      ) : null}
    </>
  );
}
