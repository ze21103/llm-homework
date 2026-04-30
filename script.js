const API_URL = 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions';
const MODEL_ID = 'qwen3.6-plus';
const STORAGE_KEY = 'dashscope_api_key';

let apiKey = '';
let chatHistory = [];
let loadingMessageId = null;

const apiKeyInput = document.getElementById('apiKey');
const saveKeyBtn = document.getElementById('saveKey');
const userInput = document.getElementById('userInput');
const sendBtn = document.getElementById('sendBtn');
const clearBtn = document.getElementById('clearBtn');
const chatMessages = document.getElementById('chatMessages');

// 页面加载时检查是否已保存 API Key
window.addEventListener('DOMContentLoaded', () => {
    const savedKey = localStorage.getItem(STORAGE_KEY);
    if (savedKey) {
        apiKey = savedKey;
        apiKeyInput.value = savedKey;
        userInput.disabled = false;
        sendBtn.disabled = false;
    }
});

saveKeyBtn.addEventListener('click', saveApiKey);
sendBtn.addEventListener('click', sendMessage);
clearBtn.addEventListener('click', clearChat);
userInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
    }
});

function saveApiKey() {
    const key = apiKeyInput.value.trim();
    if (!key) {
        alert('请输入有效的 API Key');
        return;
    }
    apiKey = key;
    localStorage.setItem(STORAGE_KEY, key);
    userInput.disabled = false;
    sendBtn.disabled = false;
    alert('API Key 已保存，下次打开页面将自动加载');
}

function sendMessage() {
    const message = userInput.value.trim();
    if (!message) {
        alert('请输入问题');
        return;
    }

    addMessage(message, 'user');
    userInput.value = '';
    sendBtn.disabled = true;
    addLoadingMessage();

    chatHistory.push({
        role: 'user',
        content: message
    });

    fetchAIResponse();
}

async function fetchAIResponse() {
    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 30000);

        const response = await fetch(API_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`
            },
            body: JSON.stringify({
                model: MODEL_ID,
                messages: chatHistory,
                stream: false
            }),
            signal: controller.signal
        });

        clearTimeout(timeoutId);

        if (!response.ok) {
            const errorData = await response.json().catch(() => null);
            let errorMessage = errorData?.error?.message || `请求失败，状态码: ${response.status}`;
            
            if (response.status === 401 || response.status === 403) {
                errorMessage = 'API Key 无效或请求失败，请检查设置';
            } else if (response.status >= 500) {
                errorMessage = '服务器内部错误，请稍后重试';
            }
            
            throw new Error(errorMessage);
        }

        const data = await response.json();
        const aiResponse = data.choices?.[0]?.message?.content;

        if (!aiResponse) {
            throw new Error('未收到有效的响应');
        }

        removeLoadingMessage();
        chatHistory.push({
            role: 'assistant',
            content: aiResponse
        });

        addMessage(aiResponse, 'assistant');
    } catch (error) {
        removeLoadingMessage();
        
        let errorMessage = error.message;
        
        if (error.name === 'AbortError') {
            errorMessage = '请求超时，请检查网络连接后重试';
        } else if (error.message.includes('Failed to fetch') || error.message.includes('NetworkError')) {
            errorMessage = '网络连接失败，请检查网络设置';
        } else if (!error.message || error.message === 'undefined') {
            errorMessage = 'API Key 无效或请求失败，请检查设置';
        }
        
        addErrorMessage(errorMessage);
    } finally {
        sendBtn.disabled = false;
    }
}

function addMessage(content, role) {
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${role}`;

    const avatarDiv = document.createElement('div');
    avatarDiv.className = 'message-avatar';
    
    const icon = document.createElement('i');
    if (role === 'user') {
        icon.className = 'fas fa-user';
    } else {
        icon.className = 'fas fa-robot';
    }
    avatarDiv.appendChild(icon);

    const contentDiv = document.createElement('div');
    contentDiv.className = 'message-content';
    contentDiv.innerHTML = formatMarkdown(content);

    messageDiv.appendChild(avatarDiv);
    messageDiv.appendChild(contentDiv);

    chatMessages.appendChild(messageDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

function formatMarkdown(text) {
    let result = text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

    result = result.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    result = result.replace(/\*(.*?)\*/g, '<em>$1</em>');

    result = result.replace(/`([^`]+)`/g, '<code>$1</code>');

    result = result.replace(/```(\w*)\n([\s\S]*?)```/g, (match, lang, code) => {
        return `<pre><code>${code.trim()}</code></pre>`;
    });

    result = result.replace(/^> (.*)$/gm, '<blockquote>$1</blockquote>');

    result = result.replace(/^(\d+)\. (.*)$/gm, '<li>$2</li>');
    result = result.replace(/(<li>[\s\S]*?<\/li>)/g, '<ol>$1</ol>');

    result = result.replace(/^- (.*)$/gm, '<li>$1</li>');
    result = result.replace(/(<li>[\s\S]*?<\/li>)/g, (match) => {
        if (!match.includes('<ol>')) {
            return `<ul>${match}</ul>`;
        }
        return match;
    });

    result = result.replace(/\n/g, '<br>');

    return result;
}

function clearChat() {
    chatHistory = [];
    loadingMessageId = null;
    chatMessages.innerHTML = `
        <div class="welcome-message">
            <i class="fas fa-robot"></i>
            <p>您好！我是基于 Qwen3.6-Plus 的智能助手。请先输入您的 API Key，然后开始对话。</p>
        </div>
    `;
}

function addLoadingMessage() {
    const messageDiv = document.createElement('div');
    messageDiv.className = 'message assistant loading';
    messageDiv.id = 'loadingMessage';

    const avatarDiv = document.createElement('div');
    avatarDiv.className = 'message-avatar';
    const icon = document.createElement('i');
    icon.className = 'fas fa-robot';
    avatarDiv.appendChild(icon);

    const contentDiv = document.createElement('div');
    contentDiv.className = 'message-content';
    contentDiv.innerHTML = '<div class="loading-indicator"><span class="loading-dot"></span><span class="loading-dot"></span><span class="loading-dot"></span></div><p style="margin-top: 8px;">正在思考中...</p>';

    messageDiv.appendChild(avatarDiv);
    messageDiv.appendChild(contentDiv);

    chatMessages.appendChild(messageDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    loadingMessageId = 'loadingMessage';
}

function removeLoadingMessage() {
    if (loadingMessageId) {
        const loadingMessage = document.getElementById(loadingMessageId);
        if (loadingMessage) {
            loadingMessage.remove();
        }
        loadingMessageId = null;
    }
}

function addErrorMessage(content) {
    const messageDiv = document.createElement('div');
    messageDiv.className = 'message assistant error';

    const avatarDiv = document.createElement('div');
    avatarDiv.className = 'message-avatar error';
    const icon = document.createElement('i');
    icon.className = 'fas fa-exclamation-circle';
    avatarDiv.appendChild(icon);

    const contentDiv = document.createElement('div');
    contentDiv.className = 'message-content error';
    contentDiv.innerHTML = `<i class="fas fa-exclamation-triangle"></i> <span>${content}</span>`;

    messageDiv.appendChild(avatarDiv);
    messageDiv.appendChild(contentDiv);

    chatMessages.appendChild(messageDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}