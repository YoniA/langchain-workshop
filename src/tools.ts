import { mkdir, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { TavilySearch } from "@langchain/tavily";
import { tool, type ToolRuntime } from "langchain";
import { StateSchema } from "@langchain/langgraph";
import * as z from "zod";


// Short-term memory = the agent state. Add your own fields next to messages.
export const FactoryState = new StateSchema({
  author: z.string().default("Content Factory"),
  });


// A prebuilt tool: web search.
export const webSearch = new TavilySearch({ maxResults: 5 });

// A custom tool: a function + a name, a description and a schema.
export const saveDraft = tool(
  async ({ filename, markdown }, runtime: ToolRuntime<typeof FactoryState.State>) => {
    await mkdir("output", { recursive: true });
    const path = join("output", `${basename(filename, ".md")}.md`);

    // Tools can read the state: the author goes into the front matter.
    await writeFile(path, `---\nauthor: ${runtime.state.author}\n---\n\n${markdown}`, "utf8");
    return `Saved draft to ${path}`;
  },
  {
    name: "save_draft",
    description: "Save a finished draft as a markdown file. Call it once, when the draft is complete.",
    schema: z.object({
      filename: z.string().describe("Short kebab-case name, e.g. 'remote-onboarding'"),
      markdown: z.string().describe("The complete draft in markdown"),
    }),
  },
);
