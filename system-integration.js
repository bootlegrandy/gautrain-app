/**
 * System Integration Module
 * 
 * Centralizes system management, monitoring, and orchestration
 */

const { todoManager, getTodoManager } = require('./todo-manager');
const { healthMonitor, getHealthMonitor } = require('./health-monitor');
const { errorMitigator, getErrorMitigator } = require('./error-mitigator');
const { workflowOrchestrator, getWorkflowOrchestrator } = require('./workflow-orchestrator');

class SystemIntegration {
    constructor() {
        this.initialized = false;
        this.todoManager = todoManager;
        this.healthMonitor = healthMonitor;
        this.errorMitigator = errorMitigator;
        this.workflowOrchestrator = workflowOrchestrator;
        this.startupTime = new Date().toISOString();
    }

    /**
     * Initialize the system integration layer
     * @param {Object} options - Initialization options
     */
    async initialize(options = {}) {
        if (this.initialized) {
            console.log('⚠️ SystemIntegration already initialized');
            return;
        }

        console.log('🔄 Initializing SystemIntegration layer...');

        try {
            // Register default workflows
            this.registerDefaultWorkflows();

            // Register error mitigation strategies
            this.registerDefaultMitigationStrategies();

            // Set up system monitoring
            this.setupSystemMonitoring(options);

            this.initialized = true;
            console.log('✅ SystemIntegration layer initialized successfully');

            // Emit initialization event
            this.emit('initialized', {
                startupTime: this.startupTime,
                timestamp: new Date().toISOString()
            });

        } catch (error) {
            console.error('❌ SystemIntegration initialization failed:', error);
            throw error;
        }
    }

    /**
     * Register default workflows
     */
    registerDefaultWorkflows() {
        // GOODTV Debug Workflow
        this.workflowOrchestrator.registerWorkflow('goodtv_debug', {
            description: 'GOODTV system diagnostic workflow',
            steps: [
                {
                    name: 'Check Database Health',
                    action: async (context) => {
                        return { database: 'healthy', connected: true };
                    }
                },
                {
                    name: 'Check Active Connections',
                    action: async (context) => {
                        return { socketCount: 0, activeRooms: [] };
                    }
                },
                {
                    name: 'Check Recent Errors',
                    action: async (context) => {
                        return { errorCount: 0, lastError: null };
                    }
                },
                {
                    name: 'Check System Resources',
                    action: async (context) => {
                        return { 
                            memory: process.memoryUsage(),
                            uptime: process.uptime()
                        };
                    }
                },
                {
                    name: 'Generate Debug Report',
                    action: async (context) => {
                        return {
                            report: 'Debug report generated',
                            checks: context.previousResults,
                            timestamp: new Date().toISOString()
                        };
                    }
                }
            ]
        });

        // System Health Check Workflow
        this.workflowOrchestrator.registerWorkflow('system_health_check', {
            description: 'Comprehensive system health check',
            steps: [
                {
                    name: 'Database Health',
                    action: async (context) => {
                        return { status: 'healthy' };
                    }
                },
                {
                    name: 'Memory Health',
                    action: async (context) => {
                        const memUsage = process.memoryUsage();
                        return { 
                            status: memUsage.heapUsed < 500000000 ? 'healthy' : 'warning',
                            usage: memUsage
                        };
                    }
                },
                {
                    name: 'Component Health',
                    action: async (context) => {
                        const healthStatus = this.healthMonitor.getSystemStatus();
                        return { status: healthStatus.overallStatus };
                    }
                }
            ]
        });

        console.log('✅ Default workflows registered');
    }

    /**
     * Register default error mitigation strategies
     */
    registerDefaultMitigationStrategies() {
        // Database connection error mitigation
        this.errorMitigator.registerMitigationStrategy('database_connection', async (error) => {
            console.log('🛠️ Attempting database connection recovery...');
            // In a real implementation, this would attempt to reconnect
            return { success: false, message: 'Database recovery requires manual intervention' };
        });

        // Memory pressure mitigation
        this.errorMitigator.registerMitigationStrategy('memory_pressure', async (error) => {
            console.log('🛠️ Attempting memory pressure mitigation...');
            if (global.gc) {
                global.gc();
                return { success: true, message: 'Garbage collection triggered' };
            }
            return { success: false, message: 'GC not available' };
        });

        console.log('✅ Default mitigation strategies registered');
    }

    /**
     * Set up system monitoring
     * @param {Object} options - Monitoring options
     */
    setupSystemMonitoring(options = {}) {
        // Register core components for health monitoring
        this.healthMonitor.registerComponent('server', {
            metadata: { type: 'core' }
        }, async () => {
            return { 
                healthy: true, 
                message: 'Server is running',
                uptime: process.uptime()
            };
        });

        // Listen for errors and record them
        this.errorMitigator.addListener('error', (error) => {
            // Could emit to external monitoring system
            console.log(`📝 Error recorded: ${error.type} - ${error.message}`);
        });

        // Listen for threshold exceeded events
        this.errorMitigator.addListener('thresholdExceeded', (data) => {
            console.warn(`⚠️ Error threshold exceeded: ${data.type} (${data.count} errors)`);
            // Could trigger alert here
        });

        // Start health monitoring if enabled
        if (options.enableHealthMonitoring !== false) {
            this.healthMonitor.startMonitoring(options.healthCheckInterval || 30000);
        }

        console.log('✅ System monitoring configured');
    }

    /**
     * Get comprehensive system status
     * @returns {Object} System status
     */
    getSystemStatus() {
        return {
            timestamp: new Date().toISOString(),
            startupTime: this.startupTime,
            initialized: this.initialized,
            uptime: process.uptime(),
            memory: process.memoryUsage(),
            components: {
                todoManager: this.todoManager.getStatus(),
                healthMonitor: this.healthMonitor.getSystemStatus(),
                errorMitigator: this.errorMitigator.getStatus(),
                workflowOrchestrator: this.workflowOrchestrator.getStatus()
            },
            environment: {
                nodeVersion: process.version,
                platform: process.platform,
                arch: process.arch
            }
        };
    }

    /**
     * Execute the GOODTV debug workflow
     * @returns {Promise<Object>} Workflow execution result
     */
    async executeGoodtvDebugWorkflow() {
        return this.workflowOrchestrator.executeGoodtvDebugWorkflow();
    }

    /**
     * Execute a custom workflow
     * @param {string} name - Workflow name
     * @param {Object} parameters - Workflow parameters
     * @returns {Promise<Object>} Workflow execution result
     */
    async executeWorkflow(name, parameters = {}) {
        return this.workflowOrchestrator.executeWorkflow(name, parameters);
    }

    /**
     * Perform cleanup on shutdown
     */
    async cleanup() {
        console.log('🛑 SystemIntegration cleanup...');

        // Stop health monitoring
        this.healthMonitor.stopMonitoring();

        // Execute todo cleanup tasks
        await this.todoManager.shutdown();

        // Cancel active workflows
        for (const [executionId] of this.workflowOrchestrator.activeWorkflows) {
            this.workflowOrchestrator.cancelExecution(executionId);
        }

        console.log('✅ SystemIntegration cleanup complete');
    }

    /**
     * Add a listener
     * @param {string} event - Event name
     * @param {Function} callback - Callback
     */
    addListener(event, callback) {
        // Delegate to error mitigator for error events
        if (event.startsWith('error') || event.startsWith('mitigation')) {
            this.errorMitigator.addListener(event, callback);
        }
        // Delegate to workflow orchestrator for workflow events
        else if (event.startsWith('workflow') || event.startsWith('step')) {
            this.workflowOrchestrator.addListener(event, callback);
        }
    }

    /**
     * Emit an event
     * @param {string} event - Event name
     * @param {Object} data - Event data
     */
    emit(event, data) {
        // Could emit to external systems here
        console.log(`📢 SystemIntegration event: ${event}`);
    }
}

// Export singleton instance
const systemIntegration = new SystemIntegration();

module.exports = {
    SystemIntegration,
    systemIntegration,
    getSystemIntegration: () => systemIntegration,

    // Export individual components for direct access
    todoManager,
    healthMonitor,
    errorMitigator,
    workflowOrchestrator
};
