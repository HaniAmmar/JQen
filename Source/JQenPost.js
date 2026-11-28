let JQenRenderer = null;
const LoadJQenRender = () => (JQenRenderer ??= JQenModule().then((i) => {
    const render = i.cwrap("JQenRender", "string",
        ["string", "number", "string", "number", "string", "number"]);
    const l = i.lengthBytesUTF8;
    return (t, d, n = "") =>
        render(t, l(t), d, l(d), n, l(n));
}));
