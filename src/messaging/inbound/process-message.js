import { validateCommsRequest } from '@defra/grants-comms-publisher/validate'

export const processInputMessage = async (
  metrics,
  message,
  logger,
  attributes,
  _sentTimestamp
) => {
  await metrics.counter('comms-message-received')
  const { valid, errors, value } = validateCommsRequest(message)
  if (!valid) {
    await metrics.counter('comms-message-received-invalid')
    logger.error(`Invalid Comms event, cannot process: ${errors}`)
    throw new Error(`Invalid Comms event, cannot process: ${errors}`)
  }

  logger.info(
    { event: value, attributes },
    `Received Comms event: ${JSON.stringify(value)
      .replace(/"sbi":\s*".*?"/g, '"sbi":"[REDACTED]"')
      .replace(/"crn":\s*".*?"/g, '"crn":"[REDACTED]"')}`
  )
  await metrics.counter('comms-message-received-success')
}
