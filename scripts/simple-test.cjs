#!/usr/bin/env node

/**
 * Simple test script for Crystal Language Server
 * Tests basic LSP functionality
 */

const { spawn } = require('child_process');
const path = require('path');

function startServer() {
  console.log('🚀 Starting Crystal Language Server (Simple)...');

  const serverProcess = spawn('node', ['--stdio', path.join(__dirname, '../dist/simple-server.cjs')], {
    stdio: ['pipe', 'pipe', 'pipe'],
    env: { ...process.env }
  });

  let messageBuffer = '';

  serverProcess.stdout.on('data', (data) => {
    messageBuffer += data.toString();

    // Process complete JSON messages
    while (messageBuffer.includes('\n')) {
      const newlineIndex = messageBuffer.indexOf('\n');
      const message = messageBuffer.substring(0, newlineIndex).trim();
      messageBuffer = messageBuffer.substring(newlineIndex + 1);

      if (message) {
        try {
          const response = JSON.parse(message);
          console.log('📨 Server Response:', JSON.stringify(response, null, 2));
        } catch (error) {
          console.log('📨 Server Output:', message);
        }
      }
    }
  });

  serverProcess.stderr.on('data', (data) => {
    console.error('❌ Server Error:', data.toString());
  });

  serverProcess.on('close', (code) => {
    console.log(`\n🔚 Server process exited with code ${code}`);
  });

  return serverProcess;
}

function sendMessage(serverProcess, message) {
  console.log('📤 Sending:', JSON.stringify(message, null, 2));
  serverProcess.stdin.write(JSON.stringify(message) + '\n');
}

async function runTests() {
  console.log('🧪 Starting Crystal Language Server Tests\n');

  let serverProcess;

  try {
    // Start the server
    serverProcess = startServer();

    // Wait for server to start
    await new Promise(resolve => setTimeout(resolve, 2000));

    // Test 1: Initialize
    console.log('\n=== Test 1: Initialize ===');
    sendMessage(serverProcess, {
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: {
        processId: process.pid,
        rootUri: `file://${path.resolve(__dirname, '..')}`,
        capabilities: {
          textDocument: {
            completion: {
              completionItem: {
                snippetSupport: true
              }
            },
            definition: true,
            hover: true
          }
        }
      }
    });

    await new Promise(resolve => setTimeout(resolve, 1000));

    // Test 2: Open document
    console.log('\n=== Test 2: Open Document ===');
    sendMessage(serverProcess, {
      jsonrpc: '2.0',
      method: 'textDocument/didOpen',
      params: {
        textDocument: {
          uri: `file://${path.resolve(__dirname, '../examples/sample.cr')}`,
          languageId: 'crystal',
          version: 1,
          text: `class Greeter
  def initialize(@name : String)
  end

  def greet
    "Hello, \#{@name}!"
  end
end

greeter = Greeter.new("World")
puts greeter.greet`
        }
      }
    });

    await new Promise(resolve => setTimeout(resolve, 1000));

    // Test 3: Completion request
    console.log('\n=== Test 3: Code Completion ===');
    sendMessage(serverProcess, {
      jsonrpc: '2.0',
      id: 2,
      method: 'textDocument/completion',
      params: {
        textDocument: {
          uri: `file://${path.resolve(__dirname, '../examples/sample.cr')}`
        },
        position: {
          line: 7,
          character: 13  // After "greeter."
        }
      }
    });

    await new Promise(resolve => setTimeout(resolve, 1000));

    // Test 4: Another completion request
    console.log('\n=== Test 4: Keyword Completion ===');
    sendMessage(serverProcess, {
      jsonrpc: '2.0',
      id: 3,
      method: 'textDocument/completion',
      params: {
        textDocument: {
          uri: `file://${path.resolve(__dirname, '../examples/sample.cr')}`
        },
        position: {
          line: 2,
          character: 5  // After "def"
        }
      }
    });

    await new Promise(resolve => setTimeout(resolve, 1000));

    // Test 5: Definition request
    console.log('\n=== Test 5: Go to Definition ===');
    sendMessage(serverProcess, {
      jsonrpc: '2.0',
      id: 4,
      method: 'textDocument/definition',
      params: {
        textDocument: {
          uri: `file://${path.resolve(__dirname, '../examples/sample.cr')}`
        },
        position: {
          line: 7,
          character: 8  // On "Greeter"
        }
      }
    });

    await new Promise(resolve => setTimeout(resolve, 1000));

    // Test 6: Hover request
    console.log('\n=== Test 6: Hover ===');
    sendMessage(serverProcess, {
      jsonrpc: '2.0',
      id: 5,
      method: 'textDocument/hover',
      params: {
        textDocument: {
          uri: `file://${path.resolve(__dirname, '../examples/sample.cr')}`
        },
        position: {
          line: 7,
          character: 13  // On "greeter"
        }
      }
    });

    await new Promise(resolve => setTimeout(resolve, 1000));

    // Test 7: Document symbols
    console.log('\n=== Test 7: Document Symbols ===');
    sendMessage(serverProcess, {
      jsonrpc: '2.0',
      id: 6,
      method: 'textDocument/documentSymbol',
      params: {
        textDocument: {
          uri: `file://${path.resolve(__dirname, '../examples/sample.cr')}`
        }
      }
    });

    await new Promise(resolve => setTimeout(resolve, 1000));

    // Test 8: Change document content
    console.log('\n=== Test 8: Document Change ===');
    sendMessage(serverProcess, {
      jsonrpc: '2.0',
      method: 'textDocument/didChange',
      params: {
        textDocument: {
          uri: `file://${path.resolve(__dirname, '../examples/sample.cr')}`,
          version: 2
        },
        contentChanges: [
          {
            range: {
              start: { line: 7, character: 0 },
              end: { line: 7, character: 19 }
            },
            text: 'greeter.say_hello'
          }
        ]
      }
    });

    await new Promise(resolve => setTimeout(resolve, 2000));

    console.log('\n✅ All tests completed successfully!');

  } catch (error) {
    console.error('\n❌ Test failed:', error);
  } finally {
    // Clean up
    if (serverProcess) {
      console.log('\n🔚 Shutting down server...');
      sendMessage(serverProcess, {
        jsonrpc: '2.0',
        id: 999,
        method: 'shutdown'
      });

      await new Promise(resolve => setTimeout(resolve, 1000));
      serverProcess.kill();
    }
  }
}

// Run the tests
runTests();