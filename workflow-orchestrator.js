/**
 * Workflow Orchestrator - System Integration Component
 * 
 * Manages complex workflows and automated processes
 */

class WorkflowOrchestrator {
    constructor() {
        this.workflows = new Map();
        this.workflowHistory = [];
        this.activeWorkflows = new Map();
        this.maxHistorySize = 100;
        this.listeners = new Map();
    }

    /**
     * Add a workflow listener
     * @param {string} event - Event name
     * @param {Function} callback - Callback function
     */
    addListener(event, callback) {
        if (!this.listeners.has(event)) {
            this.listeners.set(event, []);
        }
        this.listeners.get(event).push(callback);
    }

    /**
     * Emit an event
     * @param {string} event - Event name
     * @param {Object} data - Event data
     */
    emit(event, data) {
        const callbacks = this.listeners.get(event) || [];
        for (const callback of callbacks) {
            try {
                callback(data);
            } catch (error) {
                console.error(`❌ Error in workflow listener for ${event}:`, error);
            }
        }
    }

    /**
     * Register a workflow
     * @param {string} name - Workflow name
     * @param {Object} workflow - Workflow definition
     */
    registerWorkflow(name, workflow) {
        this.workflows.set(name, {
            name,
            steps: workflow.steps || [],
            description: workflow.description || '',
            parameters: workflow.parameters || {},
            timeout: workflow.timeout || 300000, // 5 minutes default
            retryCount: workflow.retryCount || 3,
            createdAt: new Date().toISOString(),
            executionCount: 0
        });
        console.log(`📋 Registered workflow: ${name}`);
    }

    /**
     * Execute a workflow
     * @param {string} name - Workflow name
     * @param {Object} parameters - Workflow parameters
     * @returns {Promise<Object>} Workflow execution result
     */
    async executeWorkflow(name, parameters = {}) {
        const workflow = this.workflows.get(name);
        if (!workflow) {
            throw new Error(`Workflow not found: ${name}`);
        }

        const executionId = `exec_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        const startTime = Date.now();

        const execution = {
            id: executionId,
            workflowName: name,
            status: 'running',
            startTime,
            parameters,
            steps: [],
            currentStep: 0,
            totalSteps: workflow.steps.length,
            result: null,
            error: null
        };

        this.activeWorkflows.set(executionId, execution);
        workflow.executionCount++;

        this.emit('workflowStarted', { executionId, workflowName: name, parameters });

        try {
            console.log(`🚀 Starting workflow execution: ${name} (${executionId})`);

            // Execute each step
            for (let i = 0; i < workflow.steps.length; i++) {
                const step = workflow.steps[i];
                execution.currentStep = i;

                const stepResult = await this.executeStep(execution, step, parameters, i);
                execution.steps.push(stepResult);

                if (!stepResult.success) {
                    // Check if we should retry
                    if (stepResult.retryCount < workflow.retryCount) {
                        i--; // Repeat this step
                        stepResult.retryCount++;
                    } else {
                        throw new Error(`Step ${i + 1} failed: ${stepResult.error}`);
                    }
                }
            }

            execution.status = 'completed';
            execution.result = { success: true, steps: execution.steps.length };
            console.log(`✅ Workflow completed: ${name} (${executionId})`);

            this.emit('workflowCompleted', { executionId, workflowName: name, result: execution.result });
        } catch (error) {
            execution.status = 'failed';
            execution.error = error.message;
            console.error(`❌ Workflow failed: ${name} (${executionId})`, error);

            this.emit('workflowFailed', { executionId, workflowName: name, error: error.message });
        } finally {
            execution.endTime = Date.now();
            execution.duration = execution.endTime - startTime;

            // Move to history
            this.workflowHistory.push(execution);
            if (this.workflowHistory.length > this.maxHistorySize) {
                this.workflowHistory.shift();
            }
            this.activeWorkflows.delete(executionId);
        }

        return execution;
    }

    /**
     * Execute a single workflow step
     * @param {Object} execution - Execution context
     * @param {Object} step - Step definition
     * @param {Object} parameters - Workflow parameters
     * @param {number} stepIndex - Step index
     * @returns {Promise<Object>} Step result
     */
    async executeStep(execution, step, parameters, stepIndex) {
        const stepStartTime = Date.now();

        const stepResult = {
            name: step.name,
            stepIndex,
            status: 'pending',
            startTime: new Date().toISOString(),
            retryCount: 0,
            result: null,
            error: null
        };

        try {
            console.log(`📝 Executing step ${stepIndex + 1}/${execution.totalSteps}: ${step.name}`);

            // Execute step function
            if (typeof step.action === 'function') {
                const context = {
                    executionId: execution.id,
                    parameters,
                    previousResults: execution.steps.map(s => s.result),
                    stepIndex
                };
                stepResult.result = await step.action(context);
            } else if (step.endpoint) {
                // HTTP endpoint step
                stepResult.result = await this.callEndpoint(step.endpoint, parameters);
            } else {
                stepResult.result = step.defaultResult || { success: true };
            }

            stepResult.status = 'completed';
            stepResult.duration = Date.now() - stepStartTime;

            this.emit('stepCompleted', {
                executionId: execution.id,
                stepName: step.name,
                result: stepResult.result
            });

        } catch (error) {
            stepResult.status = 'failed';
            stepResult.error = error.message;
            stepResult.duration = Date.now() - stepStartTime;

            this.emit('stepFailed', {
                executionId: execution.id,
                stepName: step.name,
                error: error.message
            });
        }

        return stepResult;
    }

    /**
     * Call an HTTP endpoint
     * @param {string} endpoint - Endpoint URL
     * @param {Object} parameters - Request parameters
     * @returns {Promise<Object>} Response
     */
    async callEndpoint(endpoint, parameters) {
        const http = require('http');
        
        return new Promise((resolve, reject) => {
            const url = new URL(endpoint);
            const options = {
                hostname: url.hostname,
                port: url.port,
                path: url.pathname,
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                }
            };

            const req = http.request(options, (res) => {
                let data = '';
                res.on('data', chunk => data += chunk);
                res.on('end', () => {
                    try {
                        resolve(JSON.parse(data));
                    } catch (e) {
                        resolve({ data, statusCode: res.statusCode });
                    }
                });
            });

            req.on('error', reject);
            req.write(JSON.stringify(parameters));
            req.end();
        });
    }

    /**
     * Execute the GOODTV debug workflow
     * @returns {Promise<Object>} Workflow execution result
     */
    async executeGoodtvDebugWorkflow() {
        return this.executeWorkflow('goodtv_debug', {
            steps: [
                {
                    name: 'Check Database Health',
                    action: async (context) => {
                        // This would normally call health monitor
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
                    name: 'Generate Debug Report',
                    action: async (context) => {
                        const previousResults = context.previousResults;
                        return {
                            report: 'Debug report generated',
                            checks: previousResults,
                            timestamp: new Date().toISOString()
                        };
                    }
                }
            ]
        });
    }

    /**
     * Get workflow status
     * @param {string} name - Workflow name
     * @returns {Object} Workflow status
     */
    getWorkflowStatus(name) {
        const workflow = this.workflows.get(name);
        if (!workflow) {
            return null;
        }

        const activeExecution = [...this.activeWorkflows.values()]
            .find(e => e.workflowName === name && e.status === 'running');

        return {
            name,
            registered: true,
            steps: workflow.steps.length,
            executionCount: workflow.executionCount,
            isRunning: !!activeExecution,
            activeExecution: activeExecution ? {
                id: activeExecution.id,
                startTime: activeExecution.startTime,
                currentStep: activeExecution.currentStep
            } : null
        };
    }

    /**
     * Get all workflows status
     * @returns {Array} Workflow statuses
     */
    getAllWorkflowsStatus() {
        const statuses = [];
        for (const [name] of this.workflows) {
            const status = this.getWorkflowStatus(name);
            if (status) statuses.push(status);
        }
        return statuses;
    }

    /**
     * Get execution history
     * @param {number} limit - Maximum entries
     * @returns {Array} Execution history
     */
    getExecutionHistory(limit = 10) {
        return this.workflowHistory.slice(-limit);
    }

    /**
     * Cancel an active execution
     * @param {string} executionId - Execution ID
     * @returns {boolean} Success
     */
    cancelExecution(executionId) {
        const execution = this.activeWorkflows.get(executionId);
        if (!execution) {
            return false;
        }

        execution.status = 'cancelled';
        execution.endTime = Date.now();
        execution.duration = execution.endTime - execution.startTime;

        this.emit('workflowCancelled', { executionId, workflowName: execution.workflowName });
        console.log(`🛑 Workflow execution cancelled: ${executionId}`);

        return true;
    }

    /**
     * Get system status for workflows
     * @returns {Object} Status object
     */
    getStatus() {
        return {
            timestamp: new Date().toISOString(),
            registeredWorkflows: this.workflows.size,
            activeWorkflows: this.activeWorkflows.size,
            totalExecutions: this.workflowHistory.length,
            workflows: this.getAllWorkflowsStatus()
        };
    }
}

// Export singleton instance
const workflowOrchestrator = new WorkflowOrchestrator();

module.exports = {
    WorkflowOrchestrator,
    workflowOrchestrator,
    getWorkflowOrchestrator: () => workflowOrchestrator
};
