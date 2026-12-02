import { mkdir, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { TavilySearch } from "@langchain/tavily";
import { HumanMessage, initChatModel, tool, type ToolRuntime } from "langchain";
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

// Multimodal: a message's content is a list of blocks (text, image, audio, file).
const vision = await initChatModel("openai:gpt-5.4-mini", { maxTokens: 400 });

export const describeImage = tool(
  async ({ imageUrl }) => {
    const res = await fetch(imageUrl);
    if(!res.ok) return `Could not download the image (${res.status}).`;
    const data = Buffer.from(await res.arrayBuffer()).toString("base64");
    const mimeType = res.headers.get("content-type") ?? "image/jpeg";
    const message = new HumanMessage({
      contentBlocks: [
        {type: "text", text: "Describe this image for a content team: subject, mood, colors."},
        {type: "image", data, mimeType },
      ],
    });
    return (await vision.invoke([message])).text;
  },
  {
    name: "describe_image",
    description: "Look at an image (by URL) and describe it. Use it before writing about and image.",
    schema: z.object({ imageUrl: z.string().url() }),
  },
);
