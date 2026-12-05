# DataKit contributor instructions

Keep processing inside the browser and keep deployments static. Bundle runtime assets locally. Never send or persist user inputs, filenames, queries, or outputs. Only persist theme, favorites and recently used tool IDs. Use synthetic fixtures.

Register each tool centrally. Keep processing independent of React and put expensive work behind cancellable workers. Validate input and render results as text. Escape spreadsheet and SQL exports appropriately. Never enable external resource access in a local SQL engine.

Use strict TypeScript. Run unit tests, production build and browser checks before reporting completion. Label planned workflows and record measured limits in the documentation.
