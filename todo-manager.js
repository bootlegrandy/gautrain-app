/**
 * Todo Manager - System Integration Component
 * 
 * Manages system tasks, cleanup operations, and graceful shutdown
 */

class TodoManager {
    constructor() {
        this.tasks = new Map();
        this.shutdownHooks = [];
        this.isShuttingDown = false;
    }

    /**
     * Add a cleanup task
     * @param {string} name - Task name
     * @param {Function} task - Async task function
     */
    addTask(name, task) {
        this.tasks.set(name, {
            task,
            status: 'pending',
            createdAt: new Date().toISOString()
        });
        console.log(`📋 Todo task added: ${name}`);
    }

    /**
     * Add shutdown hook
     * @param {Function} hook - Shutdown callback
     */
    addShutdownHook(hook) {
        this.shutdownHooks.push(hook);
    }

    /**
     * Execute a specific task
     * @param {string} name - Task name
     * @returns {Promise} Task result
     */
    async executeTask(name) {
        const taskInfo = this.tasks.get(name);
        if (!taskInfo) {
            throw new Error(`Task not found: ${name}`);
        }

        try {
            taskInfo.status = 'running';
            taskInfo.startedAt = new Date().toISOString();
            
            const result = await taskInfo.task();
            
            taskInfo.status = 'completed';
            taskInfo.completedAt = new Date().toISOString();
            taskInfo.result = result;
            
            console.log(`✅ Todo task completed: ${name}`);
            return result;
        } catch (error) {
            taskInfo.status = 'failed';
            taskInfo.failedAt = new Date().toISOString();
            taskInfo.error = error.message;
            console.error(`❌ Todo task failed: ${name}`, error);
            throw error;
        }
    }

    /**
     * Execute all pending tasks
     * @returns {Promise} Results map
     */
    async executeAll() {
        const results = new Map();
        
        for (const [name, taskInfo] of this.tasks) {
            if (taskInfo.status === 'pending') {
                try {
                    results.set(name, await this.executeTask(name));
                } catch (error) {
                    results.set(name, { error: error.message });
                }
            }
        }
        
        return results;
    }

    /**
     * Perform graceful shutdown
     */
    async shutdown() {
        if (this.isShuttingDown) {
            console.log('⚠️ Already shutting down...');
            return;
        }

        this.isShuttingDown = true;
        console.log('🛑 Initiating graceful shutdown...');

        // Execute all shutdown hooks
        for (const hook of this.shutdownHooks) {
            try {
                await hook();
            } catch (error) {
                console.error('❌ Shutdown hook error:', error);
            }
        }

        // Execute pending cleanup tasks
        await this.executeAll();

        console.log('✅ Graceful shutdown completed');
    }

    /**
     * Get system status
     * @returns {Object} Status object
     */
    getStatus() {
        const taskStatus = {};
        for (const [name, info] of this.tasks) {
            taskStatus[name] = {
                status: info.status,
                createdAt: info.createdAt,
                startedAt: info.startedAt,
                completedAt: info.completedAt
            };
        }

        return {
            totalTasks: this.tasks.size,
            pendingTasks: [...this.tasks.values()].filter(t => t.status === 'pending').length,
            runningTasks: [...this.tasks.values()].filter(t => t.status === 'running').length,
            completedTasks: [...this.tasks.values()].filter(t => t.status === 'completed').length,
            failedTasks: [...this.tasks.values()].filter(t => t.status === 'failed').length,
            isShuttingDown: this.isShuttingDown,
            shutdownHooksCount: this.shutdownHooks.length,
            tasks: taskStatus
        };
    }

    /**
     * Get list of pending tasks
     * @returns {Array} Pending task names
     */
    getPendingTasks() {
        return [...this.tasks.entries()]
            .filter(([_, task]) => task.status === 'pending')
            .map(([name]) => name);
    }

    /**
     * Check if all tasks are complete
     * @returns {boolean}
     */
    areAllTasksComplete() {
        const tasks = [...this.tasks.values()];
        return tasks.length > 0 && tasks.every(t => t.status === 'completed');
    }
}

// Export singleton instance
const todoManager = new TodoManager();

module.exports = {
    TodoManager,
    todoManager,
    getTodoManager: () => todoManager
};
