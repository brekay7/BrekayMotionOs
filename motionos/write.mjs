/** Local inference. Data from stdin never becomes code or a shell argument. */
import { readFileSync } from "node:fs"
import { getLlama, LlamaChatSession } from "node-llama-cpp"

const request = JSON.parse(readFileSync(0, "utf8"))
const llama = await getLlama({ gpu:false, build:"never" })
const model = await llama.loadModel({modelPath:process.argv[2]})
const context = await model.createContext({contextSize:4096,threads:4})
try {
    const grammar = await llama.createGrammarForJsonSchema({
        type: "object",
        properties: {scenes:{type:"array",minItems:6,maxItems:6,items:{
            type:"object",properties:{
                headline:{type:"string",minLength:2,maxLength:35},
                speech:{type:"string",minLength:8,maxLength:100}
            }
        }}}
    })
    const session = new LlamaChatSession({
        contextSequence:context.getSequence(),
        systemPrompt:request.direction
    })
    const text = await session.prompt(JSON.stringify(request.input), {
        grammar,temperature:0.32,seed:request.seed,maxTokens:720
    })
    console.log(JSON.stringify(grammar.parse(text)))
} finally {
    await context.dispose()
    await model.dispose()
    await llama.dispose()
}
