const Joi = require('joi');

// Common validation schemas
const schemas = {
    // Authentication schemas
    login: Joi.object({
        username: Joi.string().alphanum().min(3).max(30).required(),
        password: Joi.string().min(6).max(128).required()
    }),

    userLogin: Joi.object({
        username: Joi.string().alphanum().min(3).max(30).required(),
        email: Joi.string().email().optional()
    }),

    // Room schemas
    createRoom: Joi.object({
        name: Joi.string().min(1).max(100).required().trim(),
        type: Joi.string().valid('watch', 'vibe').required(),
        description: Joi.string().max(500).optional().allow(''),
        maxParticipants: Joi.number().integer().min(2).max(50).default(10)
    }),

    updateRoom: Joi.object({
        name: Joi.string().min(1).max(100).optional().trim(),
        description: Joi.string().max(500).optional().allow(''),
        maxParticipants: Joi.number().integer().min(2).max(50).optional()
    }),

    // Interview schemas
    interviewResponse: Joi.object({
        questionId: Joi.number().integer().positive().required(),
        question: Joi.string().min(1).max(1000).required(),
        answer: Joi.string().min(1).max(2000).required()
    }),

    completeInterview: Joi.object({
        responses: Joi.array().items(
            Joi.object({
                questionId: Joi.number().integer().positive().required(),
                question: Joi.string().min(1).max(1000).required(),
                answer: Joi.string().min(1).max(2000).required()
            })
        ).min(1).required()
    }),

    // Content schemas
    createContent: Joi.object({
        title: Joi.string().min(1).max(200).required().trim(),
        type: Joi.string().valid('post', 'video', 'image', 'audio').default('post'),
        description: Joi.string().max(1000).optional().allow(''),
        tags: Joi.string().optional().allow(''),
        status: Joi.string().valid('draft', 'published', 'archived').default('draft')
    }),

    // Message schemas
    sendMessage: Joi.object({
        content: Joi.string().min(1).max(1000).required().trim(),
        type: Joi.string().valid('text', 'voice', 'system').default('text')
    }),

    // Alfred chat schemas
    alfredChat: Joi.object({
        message: Joi.string().min(1).max(1000).required().trim()
    }),

    // File upload schemas
    fileUpload: Joi.object({
        filename: Joi.string().min(1).max(255).required(),
        useMux: Joi.boolean().default(false)
    }),

    // Privacy settings
    updatePrivacy: Joi.object({
        isPublic: Joi.boolean().required()
    })
};

// Validation middleware factory
function validate(schemaName) {
    return (req, res, next) => {
        const schema = schemas[schemaName];
        if (!schema) {
            console.error(`❌ Validation schema '${schemaName}' not found`);
            return res.status(500).json({ error: 'Internal server error' });
        }

        const { error, value } = schema.validate(req.body, {
            abortEarly: false, // Return all validation errors
            stripUnknown: true, // Remove unknown fields
            convert: true // Convert types automatically
        });

        if (error) {
            const validationErrors = error.details.map(detail => ({
                field: detail.path.join('.'),
                message: detail.message,
                value: detail.context.value
            }));

            console.log(`❌ Validation failed for ${schemaName}:`, validationErrors);
            return res.status(400).json({
                error: 'Validation failed',
                details: validationErrors
            });
        }

        // Replace request body with validated and sanitized data
        req.body = value;
        console.log(`✅ Validation passed for ${schemaName}:`, value);
        next();
    };
}

// URL parameter validation
function validateParams(schema) {
    return (req, res, next) => {
        const { error, value } = schema.validate(req.params, {
            abortEarly: false,
            stripUnknown: true,
            convert: true
        });

        if (error) {
            const validationErrors = error.details.map(detail => ({
                field: detail.path.join('.'),
                message: detail.message
            }));

            console.log(`❌ Parameter validation failed:`, validationErrors);
            return res.status(400).json({
                error: 'Invalid parameters',
                details: validationErrors
            });
        }

        req.params = value;
        next();
    };
}

// Query parameter validation
function validateQuery(schema) {
    return (req, res, next) => {
        const { error, value } = schema.validate(req.query, {
            abortEarly: false,
            stripUnknown: true,
            convert: true
        });

        if (error) {
            const validationErrors = error.details.map(detail => ({
                field: detail.path.join('.'),
                message: detail.message
            }));

            console.log(`❌ Query validation failed:`, validationErrors);
            return res.status(400).json({
                error: 'Invalid query parameters',
                details: validationErrors
            });
        }

        req.query = value;
        next();
    };
}

// Common parameter schemas
const paramSchemas = {
    roomId: Joi.object({
        roomId: Joi.number().integer().positive().required()
    }),
    userId: Joi.object({
        userId: Joi.number().integer().positive().required()
    }),
    contentId: Joi.object({
        id: Joi.number().integer().positive().required()
    })
};

// Common query schemas
const querySchemas = {
    pagination: Joi.object({
        limit: Joi.number().integer().min(1).max(100).default(20),
        offset: Joi.number().integer().min(0).default(0)
    }),
    roomFilter: Joi.object({
        type: Joi.string().valid('watch', 'vibe', 'personal').optional(),
        isActive: Joi.boolean().optional(),
        isPublic: Joi.boolean().optional(),
        limit: Joi.number().integer().min(1).max(100).default(20),
        offset: Joi.number().integer().min(0).default(0)
    })
};

// Sanitization helpers
function sanitizeHtml(str) {
    if (typeof str !== 'string') return str;
    
    // Basic HTML sanitization - remove script tags and dangerous attributes
    return str
        .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
        .replace(/on\w+="[^"]*"/gi, '')
        .replace(/javascript:/gi, '')
        .replace(/vbscript:/gi, '')
        .replace(/data:/gi, '')
        .trim();
}

function sanitizeString(str) {
    if (typeof str !== 'string') return str;
    
    // Remove potentially dangerous characters
    return str
        .replace(/[\x00-\x1F\x7F]/g, '') // Remove control characters
        .replace(/[\u0000-\u001F\u007F-\u009F]/g, '') // Remove Unicode control characters
        .trim();
}

// Middleware to sanitize string fields
function sanitizeStrings(req, res, next) {
    const sanitizeObject = (obj) => {
        if (typeof obj === 'string') {
            return sanitizeString(obj);
        }
        
        if (Array.isArray(obj)) {
            return obj.map(sanitizeObject);
        }
        
        if (obj && typeof obj === 'object') {
            const sanitized = {};
            for (const [key, value] of Object.entries(obj)) {
                sanitized[key] = sanitizeObject(value);
            }
            return sanitized;
        }
        
        return obj;
    };

    // Sanitize request body
    if (req.body) {
        req.body = sanitizeObject(req.body);
    }

    // Sanitize query parameters
    if (req.query) {
        req.query = sanitizeObject(req.query);
    }

    // Sanitize URL parameters
    if (req.params) {
        req.params = sanitizeObject(req.params);
    }

    next();
}

module.exports = {
    validate,
    validateParams,
    validateQuery,
    schemas,
    paramSchemas,
    querySchemas,
    sanitizeStrings,
    sanitizeHtml,
    sanitizeString
};
