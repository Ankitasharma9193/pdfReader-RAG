import * as dotenv from 'dotenv';
dotenv.config();

import { PDFLoader } from '@langchain/community/document_loaders/fs/pdf';
import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';
import { Document } from '@langchain/core/documents';
import { GoogleGenerativeAIEmbeddings } from '@langchain/google-genai';
import { Pinecone } from '@pinecone-database/pinecone';
import { PineconeStore } from '@langchain/pinecone';

async function index() {

  // load pdf
  const PDF_PATH = './src/Dsa.pdf';
  const pdfLoader = new PDFLoader(PDF_PATH);
  const rawDocs = await pdfLoader.load();
  console.log('rawDocs ~~~~~``', rawDocs.length);

  // chunk pdf
  const textSplitter = new RecursiveCharacterTextSplitter({
    chunkSize: 1000,
    chunkOverlap: 200,
  });
  const chunks: Document[] | undefined = await textSplitter.splitDocuments(rawDocs);
  // console.log('chunks ~~~~~``', chunks.length);
  
  // initializing embedding model
  const apiKey = process.env.GEMINI_API_KEY!;

  const embedder = new GoogleGenerativeAIEmbeddings({
        apiKey,
        model: 'text-embedding-004',
    });

  // Initialize Pinecone client
  const PineconeClient = new Pinecone({
    apiKey: process.env.PINECONE_API_KEY!,
  });
  const pineConeIndexName = process.env.PINECONE_INDEX_NAME!;
  const pineconeIndex = PineconeClient.Index(pineConeIndexName);

  // create vector store, store chunks in vector db
  if(!chunks) {
    throw new Error('No chunks found');
  }
  await PineconeStore.fromDocuments(chunks, embedder, {
    pineconeIndex,
    maxConcurrency: 5,
  });

  console.log('ingestion complete !');
}

index();
