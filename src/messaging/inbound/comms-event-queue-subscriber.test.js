import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  configureAndStartMessaging,
  stopMessageSubscriber
} from './comms-event-queue-subscriber.js'
import { SqsSubscriber } from '@defra/grants-config-utils/sqs-subscriber'
import { processInputMessage } from './process-message.js'

vi.mock('@defra/grants-config-utils/sqs-subscriber')
vi.mock('./process-message.js')

describe('comms-event-queue-subscriber', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should configure and start the subscriber', async () => {
    const metrics = {}
    const startMock = vi.fn().mockResolvedValue()
    SqsSubscriber.mockImplementation(function () {
      this.start = startMock
    })

    await configureAndStartMessaging(metrics)

    expect(SqsSubscriber).toHaveBeenCalled()
    expect(startMock).toHaveBeenCalled()
  })

  it('should stop the subscriber', async () => {
    const stopMock = vi.fn().mockResolvedValue()
    SqsSubscriber.mockImplementation(function () {
      this.start = vi.fn().mockResolvedValue()
      this.stop = stopMock
    })

    await configureAndStartMessaging({})
    await stopMessageSubscriber()

    expect(stopMock).toHaveBeenCalled()
  })

  it('should call processInputMessage when a message is received', async () => {
    let onMessageCallback
    SqsSubscriber.mockImplementation(function (options) {
      onMessageCallback = options.onMessage
      this.start = vi.fn().mockResolvedValue()
    })

    const metrics = { counter: vi.fn() }
    await configureAndStartMessaging(metrics)

    const message = { body: 'test' }
    const attributes = { attr: 'val' }
    const sentTimestamp = '2026-12-15T13:54:00Z'
    await onMessageCallback(message, attributes, sentTimestamp)

    expect(processInputMessage).toHaveBeenCalledWith(
      metrics,
      message,
      expect.anything(),
      attributes,
      sentTimestamp
    )
  })
})
