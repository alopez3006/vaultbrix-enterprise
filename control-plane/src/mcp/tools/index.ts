/**
 * Vaultbrix Management MCP - Tool Registry
 * =========================================
 * Central registry for all MCP tools. Imports and registers tools from each category.
 */

import { registerTool, getToolCount } from '../index';
import { logger } from '../../lib/logger';

// Tool modules
import { registerProjectTools } from './projects';
import { registerDatabaseTools } from './database';
import { registerBackupTools } from './backups';
import { registerBranchTools } from './branches';
import { registerUserTools } from './users';
import { registerAuthTools } from './auth';
import { registerStorageTools } from './storage';
import { registerFunctionTools } from './functions';
import { registerDomainTools } from './domains';

/**
 * Initialize all MCP tools
 * Called during server startup to register all available tools.
 */
export function initializeTools(): void {
  logger.info('Initializing MCP tools...');

  // Phase 2: Core tools
  registerProjectTools();
  registerDatabaseTools();

  // Phase 3: Data management
  registerBackupTools();
  registerBranchTools();

  // Phase 4: Users & Auth
  registerUserTools();
  registerAuthTools();

  // Phase 5: Platform features
  registerStorageTools();
  registerFunctionTools();
  registerDomainTools();

  const count = getToolCount();
  logger.info({ toolCount: count }, 'MCP tools initialized');
}

// Re-export registration function for external use
export { registerTool, getToolCount } from '../index';
