import * as dotenv from 'dotenv';
dotenv.config();

import readLineSync from "readline-sync";
import { GoogleGenerativeAIEmbeddings } from '@langchain/google-genai';
import { Pinecone } from '@pinecone-database/pinecone';
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({}); // Initialize the GoogleGenAI client

type Message = {
    role: 'user' | 'model' | 'system';
    content: { text: string }[] | string;
};

const History: Message[] = [];

async function transformQuestion(question:string): Promise<string> {
    History.push({ role: 'user', content: question });

    const rewrittenQuestion = await ai.models.generateContent({
        model: "gemini-2.0-flash",
        contents: History,
        config: {
            systemInstruction: `You are a query rewriting expert. Based on the provided chat history, rephrase the "Follow Up user Question" into a complete, standalone question that can be understood without the chat history.
            Only output the rewritten question and nothing else.`,
        },
    });
    // Although the await unwrap the promise, rewritten will always be an object
    return rewrittenQuestion[0].text.trim();
};


async function chatting(question:string){
    // transform question into understandable form as per the chat history
    const standaloneQuestionAfterTransform = await transformQuestion(question);
    
    // get the embedding of the transformed question
    const embeddingModel = new GoogleGenerativeAIEmbeddings({
        apiKey: process.env.GEMINI_API_KEY!,
        model: 'text-embedding-004',
    });
    const questionEmbedding = await embeddingModel.embedQuery(standaloneQuestionAfterTransform);

    // query the vector database to get the relevant context
    const pinecone = new Pinecone({ 
        apiKey: process.env.PINECONE_API_KEY!, 
    });
    const index = pinecone.Index(process.env.PINECONE_INDEX!);

    const queryResponse = await index.query({
        vector: questionEmbedding,
        topK: 5,
        includeMetadata: true,
    });

    // extract the text only from the query response
    const context = queryResponse.matches?.map((match) => match.metadata?.text).join('\n');
   
    // push the standalone question after transform to the chat history
    History.push({ 
        role: 'user',
        content: [{ text: standaloneQuestionAfterTransform }]
    });

    const response = await ai.models.generateContent({
        model: "gemini-2.0-flash",
        contents: History,
        config: {
        systemInstruction: `You have to behave like a Data Structure and Algorithm Expert.
        You will be given a context of relevant information and a user question.
        Your task is to answer the user's question based ONLY on the provided context.
        If the answer is not in the context, you must say "I could not find the answer in the provided document."
        Keep your answers clear, concise, and educational.
        
        Context: ${context} `,
        },
    });

    // push the response to the chat history

    History.push({ 
        role: 'model',
        content: [{ text: response.text }]
    });

    console.log('Answer: ', response.text);

}

async function main(){
    const userQuery = readLineSync.question('Ask your question: ');
    await chatting(userQuery);
    main();
}
main();