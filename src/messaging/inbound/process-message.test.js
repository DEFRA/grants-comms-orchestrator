import { describe, it, expect, vi } from 'vitest'
import { processInputMessage } from './process-message.js'
import { validateCommsRequest } from '@defra/grants-comms-publisher/validate'

vi.mock('@defra/grants-comms-publisher/validate', () => ({
  validateCommsRequest: vi.fn()
}))

describe('processInputMessage', () => {
  it('should log the event when valid', async () => {
    const metrics = { counter: vi.fn().mockResolvedValue() }
    const logger = { info: vi.fn(), error: vi.fn() }
    const message = { some: 'message' }
    const attributes = { messageId: '123' }
    const value = { eventData: { sbi: '123456789', crn: 'A1234567B' } }

    validateCommsRequest.mockReturnValue({ valid: true, value })

    await processInputMessage(
      metrics,
      message,
      logger,
      attributes,
      '2026-12-15T13:54:00Z'
    )

    expect(metrics.counter).toHaveBeenCalledWith('comms-message-received')
    expect(metrics.counter).toHaveBeenCalledWith(
      'comms-message-received-success'
    )
    expect(logger.info).toHaveBeenCalledWith(
      { event: value, attributes },
      'Received Comms event: {"eventData":{"sbi":"[REDACTED]","crn":"[REDACTED]"}}'
    )
  })

  it('should throw error when invalid', async () => {
    const metrics = { counter: vi.fn().mockResolvedValue() }
    const logger = { info: vi.fn(), error: vi.fn() }
    const message = { some: 'message' }
    const attributes = { messageId: '123' }

    validateCommsRequest.mockReturnValue({ valid: false, errors: 'some error' })

    await expect(
      processInputMessage(
        metrics,
        message,
        logger,
        attributes,
        '2026-12-15T13:54:00Z'
      )
    ).rejects.toThrow('Invalid Comms event, cannot process: some error')
    expect(metrics.counter).toHaveBeenCalledWith(
      'comms-message-received-invalid'
    )
    expect(logger.error).toHaveBeenCalledWith(
      'Invalid Comms event, cannot process: some error'
    )
  })
})
