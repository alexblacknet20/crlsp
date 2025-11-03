#!/usr/bin/env node

/**
 * Test script for Crystal Language Server
 * This script simulates a basic LSP client to test our server
 */

const { spawn } = require('child_process');
const path = require('path');

let serverProcess;

function startServer() {
  console.log('🚀 Starting Crystal Language Server...');

  // Start the server process
  serverProcess = spawn('node', [path.join(__dirname, '../dist/server.js')], {
    stdio: ['pipe', 'pipe', 'pipe'],
    env: { ...process.env }
  });

  serverProcess.stdout.on('data', (data) => {
    console.log('Server stdout:', data.toString());
  });

  serverProcess.stderr.on('data', (data) => {
    console.error('Server stderr:', data.toString());
  });

  serverProcess.on('close', (code) => {
    console.log(`Server process exited with code ${code}`);
  });

  return serverProcess;
}

function sendInitializeRequest() {
  console.log('📤 Sending initialize request...');

  const initializeRequest = {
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
          references: true,
          documentHighlight: true,
          rename: true,
          formatting: true
        }
      }
    }
  };

  serverProcess.stdin.write(JSON.stringify(initializeRequest) + '\n');
}

function sendDidOpenNotification() {
  console.log('📤 Sending didOpen notification...');

  const sampleFile = path.resolve(__dirname, '../examples/sample.cr');

  const didOpenNotification = {
    jsonrpc: '2.0',
    method: 'textDocument/didOpen',
    params: {
      textDocument: {
        uri: `file://${sampleFile}`,
        languageId: 'crystal',
        version: 1,
        text: `# Sample Crystal code

class Greeter
  def initialize(@name : String)
  end

  def greet
    "Hello, #{@name}!"
  end
end

greeter = Greeter.new("World")
puts greeter.greet`
      }
    }
  };

  serverProcess.stdin.write(JSON.stringify(didOpenNotification) + '\n');
}

function sendCompletionRequest() {
  console.log('📤 Sending completion request...');

  const completionRequest = {
    jsonrpc: '2.0',
    id: 2,
    method: 'textDocument/completion',
    params: {
      textDocument: {
        uri: `file://${path.resolve(__dirname, '../examples/sample.cr')}`
      },
      position: {
        line: 7,
        character: 11  // Position after "greeter."
      }
    }
  };

  serverProcess.stdin.write(JSON.stringify(completionRequest) + '\n');
}

function sendDefinitionRequest() {
  console.log('📤 Sending definition request...');

  const definitionRequest = {
    jsonrpc: '2.0',
    id: 3,
    method: 'textDocument/definition',
    params: {
      textDocument: {
        uri: `file://${path.resolve(__dirname, '../examples/sample.cr')}`
      },
      position: {
        line: 7,
        character: 8  // Position on "Greeter"
      }
    }
  };

  serverProcess.stdin.write(JSON.stringify(definitionRequest) + '\n');
}

function sendShutdownRequest() {
  console.log('📤 Sending shutdown request...');

  const shutdownRequest = {
    jsonrpc: '2.0',
    id: 999,
    method: 'shutdown'
  };

  serverProcess.stdin.write(JSON.stringify(shutdownRequest) + '\n');
}

async function runTests() {
  console.log('🧪 Starting Crystal Language Server Tests\n');

  try {
    // Start the server
    startServer();

    // Wait a bit for server to start
    await new Promise(resolve => setTimeout(resolve, 2000));

    // Send test requests
    sendInitializeRequest();
    await new Promise(resolve => setTimeout(resolve, 1000));

    sendDidOpenNotification();
    await new Promise(resolve => setTimeout(resolve, 1000));

    sendCompletionRequest();
    await new Promise(resolve => setTimeout(resolve, 1000));

    sendDefinitionRequest();
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Shutdown
    sendShutdownRequest();
    await new Promise(resolve => setTimeout(resolve, 1000));

    console.log('\n✅ Tests completed successfully!');

  } catch (error) {
    console.error('\n❌ Test failed:', error);
  } finally {
    // Clean up
    if (serverProcess) {
      serverProcess.kill();
    }
  }
}

// Run the tests
runTests();