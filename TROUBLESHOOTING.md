# Troubleshooting Guide

This guide addresses common issues and provides solutions for Crystal Language Server problems.

## Module System Issues

### "exports is not defined in ES module scope"

**Problem**: TypeScript generates CommonJS but package.json is configured for ES modules.

**Solution**: Use the simple server which is built for CommonJS:
```bash
npm run build:simple
npm test
```

### "require is not defined in ES module scope"

**Problem**: Test scripts use CommonJS require() in ES module context.

**Solution**: Test scripts have been renamed to `.cjs` extension to use CommonJS:
```bash
node scripts/simple-test.cjs  # Works with CommonJS
```

## Installation Issues

### Dependencies Not Installing

**Problem**: `npm install` fails with errors.

**Solution**: Try these steps:
```bash
# Clear npm cache
npm cache clean --force

# Delete node_modules and package-lock.json
rm -rf node_modules package-lock.json

# Reinstall
npm install
```

### TypeScript Compilation Errors

**Problem**: `tsc` shows multiple errors.

**Solution**: Check the tsconfig.json configuration:
```bash
# Verify TypeScript version
npx tsc --version

# Check configuration
cat tsconfig.json
```

## Runtime Issues

### Server Won't Start

**Problem**: Language server process exits immediately.

**Debugging Steps**:
1. Check if the server is built:
```bash
ls -la dist/simple-server.js
```

2. Check Node.js version:
```bash
node --version  # Should be 18+
```

3. Try running manually:
```bash
node dist/simple-server.js
```

4. Check for syntax errors:
```bash
node -c dist/simple-server.js
```

### LSP Features Not Working

**Problem**: Editor shows no completion, navigation, etc.

**Debugging Steps**:
1. **Verify Server is Running**:
   - Check task manager for node processes
   - Look for server startup messages

2. **Check Editor Configuration**:
   - Verify server path is correct
   - Check file extension associations
   - Enable LSP logging

3. **Test with Simple Server**:
   ```bash
   npm run start:simple
   # Should show "Crystal Language Server (Simple) started"
   ```

### Performance Issues

**Problem**: Slow response times or high memory usage.

**Solutions**:
1. **Monitor Performance**:
   ```javascript
   // In LSP initialization options
   {
     "initializationOptions": {
       "performance": {
         "enableMonitoring": true,
         "autoOptimization": true
       }
     }
   }
   ```

2. **Check Memory Usage**:
   - Monitor Node.js process memory
   - Look for memory leak warnings in logs

3. **Optimize Workspace**:
   - Exclude large directories from analysis
   - Close unused files

## Editor-Specific Issues

### VS Code

#### Extension Conflicts

**Problem**: Multiple Crystal extensions causing conflicts.

**Solution**: Disable conflicting extensions:
- Open VS Code Extensions (Ctrl+Shift+X)
- Search for "Crystal"
- Disable all except one (preferably the official one)

#### Configuration Not Applied

**Problem**: Settings changes not taking effect.

**Solution**:
1. Restart VS Code completely
2. Check settings.json syntax:
```bash
code --list-extensions | grep crystal
```

#### LSP Logs

**Problem**: Need to see detailed LSP communication.

**Solution**: Enable verbose logging in settings.json:
```json
{
  "crystal-lang.trace.server": "verbose",
  "crystal-lang.trace.extension": "verbose"
}
```

### Neovim

#### LSP Client Not Connecting

**Problem**: nvim-lspconfig not connecting to server.

**Debugging Steps**:
1. Check nvim-lspconfig installation:
```lua
:lua print(require('lspconfig').crystalline.setup)
```

2. Check LSP logs:
```vim
:LspLog
```

3. Verify server command:
```lua
:lua print(vim.inspect(require('lspconfig.configs').crystalline))
```

#### Filetype Detection

**Problem**: Crystal files not recognized.

**Solution**: Add filetype detection:
```lua
vim.cmd([[autocmd BufRead,BufNewFile *.cr set filetype=crystal]])
```

#### No Completion

**Problem**: No completion suggestions in Neovim.

**Solution**: Check completion setup:
```lua
local capabilities = require('cmp_nvim_lsp').default_capabilities()
require('lspconfig').crystalline.setup {
  capabilities = capabilities,
}
```

## Testing Issues

### Automated Test Failures

**Problem**: `npm test` shows errors.

**Debugging Steps**:
1. Check server is built:
```bash
npm run build:simple
```

2. Run test manually:
```bash
node scripts/simple-test.cjs
```

3. Check for port conflicts:
```bash
netstat -an | grep LISTEN
```

### Test Timing Issues

**Problem**: Tests fail due to timing.

**Solution**: Increase timeouts in test script:
```javascript
// In scripts/simple-test.cjs
await new Promise(resolve => setTimeout(resolve, 5000)); // Increase to 5 seconds
```

### Missing Dependencies

**Problem**: Cannot find modules in compiled server.

**Solution**: Check node_modules in dist folder:
```bash
# Copy node_modules if needed
cp -r node_modules dist/
```

## Development Issues

### TypeScript Type Errors

**Problem**: Type errors in source files.

**Solution**: Update type definitions:
```bash
npm install --save-dev @types/node
npm install --save-dev @types/vscode-languageserver
```

### Import Path Issues

**Problem**: Module not found errors.

**Solution**: Check import paths and module resolution:
```bash
# Verify file exists
ls -la src/core/lsp/navigation.ts

# Check TypeScript path mapping
grep -r "paths" tsconfig.json
```

### Build Process Issues

**Problem**: Build process creates incorrect output.

**Solution**: Clean and rebuild:
```bash
rm -rf dist
npm run build:simple
```

## Performance Debugging

### Memory Leaks

**Symptoms**: Memory usage continuously increases.

**Debugging Tools**:
```javascript
// Add to server startup
if (process.env.DEBUG) {
  setInterval(() => {
    const mem = process.memoryUsage();
    console.log('Memory:', {
      rss: Math.round(mem.rss / 1024 / 1024) + 'MB',
      heapUsed: Math.round(mem.heapUsed / 1024 / 1024) + 'MB'
    });
  }, 5000);
}
```

### Slow Response Times

**Symptoms**: LSP requests taking >1 second.

**Debugging Steps**:
1. Enable request logging:
```javascript
// Add request timing logging
connection.onRequest((method, params) => {
  const start = Date.now();
  return handler(method, params).finally(() => {
    console.log(`${method} took ${Date.now() - start}ms`);
  });
});
```

2. Profile the server:
```bash
node --prof dist/simple-server.js
```

## Getting Help

### Debug Information Collection

When reporting issues, collect this information:

1. **System Info**:
```bash
node --version
npm --version
uname -a  # Linux/Mac
systeminfo  # Windows
```

2. **Project Info**:
```bash
git status
git log --oneline -5
npm list --depth=0
```

3. **Server Logs**:
- Console output when starting server
- LSP communication logs
- Error messages and stack traces

4. **Configuration**:
- Editor LSP configuration
- TypeScript configuration
- Package.json configuration

### Common Error Messages

| Error | Cause | Solution |
|-------|--------|----------|
| `Module not found` | Incorrect import paths | Fix import statements |
| `Cannot find module` | Missing dependencies | Run `npm install` |
| `EADDRINUSE` | Port already in use | Kill existing processes |
| `ETIMEDOUT` | Request timeout | Increase timeout values |

### Support Channels

1. **GitHub Issues**: Report bugs and feature requests
2. **Documentation**: Check TESTING.md and README.md
3. **Community**: Crystal language forums and Discord

## Quick Fixes Summary

```bash
# Most common fix sequence
npm cache clean --force
rm -rf node_modules dist package-lock.json
npm install
npm run build:simple
npm test
```

If issues persist, try:
```bash
# Reset to known working state
git clean -fd
git checkout HEAD -- .
npm install
npm run build:simple
```