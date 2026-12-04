

test("OpenCode free models are included in the chat model provider allow-list", () => {
  expect(FREE_MODEL_PROVIDER_IDS).toContain("opencode")
})
