"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __generator = (this && this.__generator) || function (thisArg, body) {
    var _ = { label: 0, sent: function() { if (t[0] & 1) throw t[1]; return t[1]; }, trys: [], ops: [] }, f, y, t, g;
    return g = { next: verb(0), "throw": verb(1), "return": verb(2) }, typeof Symbol === "function" && (g[Symbol.iterator] = function() { return this; }), g;
    function verb(n) { return function (v) { return step([n, v]); }; }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while (g && (g = 0, op[0] && (_ = 0)), _) try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [op[0] & 2, t.value];
            switch (op[0]) {
                case 0: case 1: t = op; break;
                case 4: _.label++; return { value: op[1], done: false };
                case 5: _.label++; y = op[1]; op = [0]; continue;
                case 7: op = _.ops.pop(); _.trys.pop(); continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) { _ = 0; continue; }
                    if (op[0] === 3 && (!t || (op[1] > t[0] && op[1] < t[3]))) { _.label = op[1]; break; }
                    if (op[0] === 6 && _.label < t[1]) { _.label = t[1]; t = op; break; }
                    if (t && _.label < t[2]) { _.label = t[2]; _.ops.push(op); break; }
                    if (t[2]) _.ops.pop();
                    _.trys.pop(); continue;
            }
            op = body.call(thisArg, _);
        } catch (e) { op = [6, e]; y = 0; } finally { f = t = 0; }
        if (op[0] & 5) throw op[1]; return { value: op[0] ? op[1] : void 0, done: true };
    }
};
Object.defineProperty(exports, "__esModule", { value: true });
var dotenv = require("dotenv");
dotenv.config();
var generative_ai_1 = require("@google/generative-ai");
var readLineSync = require("readline-sync");
var google_genai_1 = require("@langchain/google-genai");
var pinecone_1 = require("@pinecone-database/pinecone");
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
var ai = new generative_ai_1.GoogleGenerativeAI(process.env.GEMINI_API_KEY); // Initialize the GoogleGenAI client
var History = [];
function transformQuestion(question) {
    return __awaiter(this, void 0, void 0, function () {
        var rewrittenQuestion, chat, result, response;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    History.push({ role: 'user', parts: [{ text: question }] });
                    return [4 /*yield*/, ai.getGenerativeModel({
                            model: "gemini-2.0-flash",
                            systemInstruction: "You are a query rewriting expert. Based on the provided chat history, rephrase the \"Follow Up user Question\" into a complete, standalone question that can be understood without the chat history.\n            Only output the rewritten question and nothing else.",
                        })];
                case 1:
                    rewrittenQuestion = _a.sent();
                    chat = rewrittenQuestion.startChat({
                        history: History,
                    });
                    return [4 /*yield*/, chat.sendMessage(question)];
                case 2:
                    result = _a.sent();
                    response = result.response;
                    History.pop(); // remove the last user question from history as we don't need it anymore
                    // Although the await unwrap the promise, rewritten will always be an object
                    return [2 /*return*/, response.text().trim()];
            }
        });
    });
}
;
function chatting(question) {
    var _a;
    return __awaiter(this, void 0, void 0, function () {
        var standaloneQuestionAfterTransform, embeddingModel, questionEmbedding, pinecone, index, queryResponse, context, model, response;
        return __generator(this, function (_b) {
            switch (_b.label) {
                case 0: return [4 /*yield*/, transformQuestion(question)];
                case 1:
                    standaloneQuestionAfterTransform = _b.sent();
                    embeddingModel = new google_genai_1.GoogleGenerativeAIEmbeddings({
                        apiKey: process.env.GEMINI_API_KEY,
                        model: 'text-embedding-004',
                    });
                    return [4 /*yield*/, embeddingModel.embedQuery(standaloneQuestionAfterTransform)];
                case 2:
                    questionEmbedding = _b.sent();
                    pinecone = new pinecone_1.Pinecone({
                        apiKey: process.env.PINECONE_API_KEY,
                    });
                    index = pinecone.Index(process.env.PINECONE_INDEX);
                    return [4 /*yield*/, index.query({
                            vector: questionEmbedding,
                            topK: 5,
                            includeMetadata: true,
                        })];
                case 3:
                    queryResponse = _b.sent();
                    context = (_a = queryResponse.matches) === null || _a === void 0 ? void 0 : _a.map(function (match) { var _a; return (_a = match.metadata) === null || _a === void 0 ? void 0 : _a.text; }).join('\n');
                    // push the standalone question after transform to the chat history
                    History.push({
                        role: 'user',
                        parts: [{ text: standaloneQuestionAfterTransform }]
                    });
                    model = ai.getGenerativeModel({ model: "gemini-2.0-flash" });
                    return [4 /*yield*/, model.generateContent({
                            contents: History,
                            systemInstruction: "You have to behave like a Data Structure and Algorithm Expert.\n        You will be given a context of relevant information and a user question.\n        Your task is to answer the user's question based ONLY on the provided context.\n        If the answer is not in the context, you must say \"I could not find the answer in the provided document.\"\n        Keep your answers clear, concise, and educational.\n        \n        Context: ".concat(context, " "),
                        })];
                case 4:
                    response = _b.sent();
                    // push the response to the chat history
                    History.push({
                        role: 'model',
                        parts: [{ text: response.response.text() }]
                    });
                    console.log('Answer: ', response.response.text());
                    return [2 /*return*/];
            }
        });
    });
}
function main() {
    return __awaiter(this, void 0, void 0, function () {
        var userQuery, err_1;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    _a.trys.push([0, 2, , 3]);
                    userQuery = readLineSync.question('Ask your question: ');
                    return [4 /*yield*/, chatting(userQuery)];
                case 1:
                    _a.sent();
                    main();
                    return [3 /*break*/, 3];
                case 2:
                    err_1 = _a.sent();
                    console.error('💥 Error in main:', err_1);
                    return [3 /*break*/, 3];
                case 3: return [2 /*return*/];
            }
        });
    });
}
main();
