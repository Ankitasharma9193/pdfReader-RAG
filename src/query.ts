import * as dotenv from 'dotenv';
dotenv.config();

import { GoogleGenerativeAI } from "@google/generative-ai";
import * as readLineSync from "readline-sync";
import { GoogleGenerativeAIEmbeddings } from '@langchain/google-genai';
import { Pinecone } from '@pinecone-database/pinecone';

if (!process.env.GEMINI_API_KEY) {
  console.error("❌ Missing GEMINI_API_KEY in .env");
  process.exit(1);
}
if (!process.env.PINECONE_API_KEY) {
  console.error("❌ Missing PINECONE_API_KEY in .env");
  process.exit(1);
}
if (!process.env.PINECONE_INDEX) {
  console.error("❌ Missing PINECONE_INDEX in .env");
  process.exit(1);
}

const ai = new GoogleGenerativeAI(process.env.GEMINI_API_KEY); // Initialize the GoogleGenAI client

type Message = {
  role: 'user' | 'model';
  parts: { text: string }[];
};

const History: Message[] = [];

async function transformQuestion(question:string): Promise<string> {
    History.push({ role: 'user', parts: [{ text: question }] });

    const rewrittenQuestion = await ai.getGenerativeModel({
        model: "gemini-2.0-flash",
        systemInstruction: `You are a query rewriting expert. Based on the provided chat history, rephrase the "Follow Up user Question" into a complete, standalone question that can be understood without the chat history.
            Only output the rewritten question and nothing else.`,
    });
    const chat = rewrittenQuestion.startChat({
        history: History,
    });
    const result = await chat.sendMessage(question);
    const response = result.response;

    History.pop(); // remove the last user question from history as we don't need it anymore
    // Although the await unwrap the promise, rewritten will always be an object
    return response.text().trim();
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
        parts: [{ text: standaloneQuestionAfterTransform }]
    });
    
    const model = ai.getGenerativeModel({ model: "gemini-2.0-flash" });
    const response = await model.generateContent({
        contents: History,
        systemInstruction: `You have to behave like a Data Structure and Algorithm Expert.
        You will be given a context of relevant information and a user question.
        Your task is to answer the user's question based ONLY on the provided context.
        If the answer is not in the context, you must say "I could not find the answer in the provided document."
        Keep your answers clear, concise, and educational.
        
        Context: ${context} `,
    });

    // push the response to the chat history

    History.push({ 
        role: 'model',
        parts: [{ text: response.response.text() }]
    });

    console.log('Answer: ', response.response.text());

}

async function main() {
  try {
    const userQuery = readLineSync.question('Ask your question: ');
    await chatting(userQuery);
    main();
  } catch (err) {
    console.error('💥 Error in main:', err);
  }
}
main();
