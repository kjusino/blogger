// refractor (the Prism engine behind react-syntax-highlighter) ships no types.
// Used by src/resources/leanPrism.ts to register the Lean grammar.
declare module 'refractor' {
    const refractor: {
        register: (grammar: any) => void;
        registered: (language: string) => boolean;
        highlight: (value: string, language: string) => any[];
    };
    export default refractor;
}
