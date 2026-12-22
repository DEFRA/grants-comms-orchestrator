#!/bin/bash

rm -f /tmp/READY

export AWS_REGION=eu-west-2
export AWS_DEFAULT_REGION=eu-west-2
export AWS_ACCESS_KEY_ID=test
export AWS_SECRET_ACCESS_KEY=test

ENDPOINT="--endpoint-url=http://localhost:4566"
ACCOUNT_ID=000000000000


function create_topic() {
  local topic_name=$1

  if [[ "$topic_name" == *.fifo ]]; then
    local topic_arn=$(aws $ENDPOINT sns create-topic \
      --name "$topic_name" \
      --attributes FifoTopic=true \
      --query "TopicArn" \
      --output text)
  else
    local topic_arn=$(aws $ENDPOINT sns create-topic \
      --name "$topic_name" \
      --query "TopicArn" \
      --output text)
  fi
  echo $topic_arn
}

function is_fifo() {
  [[ "$1" == *.fifo ]]
}

function create_queue() {
  local queue_name=$1
  local dlq_name

  if is_fifo "$queue_name"; then
    local dlq_name="${queue_name%.fifo}-dead-letter-queue.fifo"
    # Create the DLQ
      local dlq_url=$(
        aws $ENDPOINT sqs create-queue \
        --queue-name "$dlq_name" \
        --attributes FifoQueue=true \
        --query "QueueUrl" --output text
      )

      local dlq_arn=$(
        aws $ENDPOINT sqs get-queue-attributes \
          --queue-url $dlq_url \
          --attribute-name "QueueArn" \
          --query "Attributes.QueueArn" \
          --output text
      )

      # Create the queue with DLQ attached
      local queue_url=$(
        aws $ENDPOINT sqs create-queue \
          --queue-name $queue_name \
          --attributes '{ "FifoQueue": "true", "RedrivePolicy": "{\"deadLetterTargetArn\":\"'$dlq_arn'\",\"maxReceiveCount\":\"1\"}" }' \
          --query "QueueUrl" \
          --output text
      )

      local queue_arn=$(
        aws $ENDPOINT sqs get-queue-attributes \
          --queue-url $queue_url \
          --attribute-name "QueueArn" \
          --query "Attributes.QueueArn" \
          --output text
      )

      echo $queue_arn
  else
    local dlq_name="${queue_name%.fifo}-dead-letter-queue"
    # Create the DLQ
      local dlq_url=$(
        aws $ENDPOINT sqs create-queue \
        --queue-name "$dlq_name" \
        --query "QueueUrl" --output text
      )

      local dlq_arn=$(
        aws $ENDPOINT sqs get-queue-attributes \
          --queue-url $dlq_url \
          --attribute-name "QueueArn" \
          --query "Attributes.QueueArn" \
          --output text
      )

      # Create the queue with DLQ attached
      local queue_url=$(
        aws $ENDPOINT sqs create-queue \
          --queue-name $queue_name \
          --attributes '{ "RedrivePolicy": "{\"deadLetterTargetArn\":\"'$dlq_arn'\",\"maxReceiveCount\":\"1\"}" }' \
          --query "QueueUrl" \
          --output text
      )

      local queue_arn=$(
        aws $ENDPOINT sqs get-queue-attributes \
          --queue-url $queue_url \
          --attribute-name "QueueArn" \
          --query "Attributes.QueueArn" \
          --output text
      )

      echo $queue_arn
  fi
}

function subscribe_queue_to_topic() {
  local topic_arn=$1
  local queue_arn=$2

  aws $ENDPOINT sns subscribe --topic-arn $topic_arn --protocol sqs --notification-endpoint $queue_arn --attributes '{ "RawMessageDelivery": "true" }'
}

function create_topic_and_queue() {
  local topic_name=$1
  local queue_name=$2

  local topic_arn=$(create_topic $topic_name)
  local queue_arn=$(create_queue $queue_name)

  subscribe_queue_to_topic $topic_arn $queue_arn
}

create_topic_and_queue "gfr__sns__grants_comms_requests" "mock_sfd_requests_sink" #out to sfd
create_topic_and_queue "mock_sfd_comms_updates" "gfr__sqs__sfd_comms_updates" #in from sfd
create_queue "gfr__sqs__grants_comms_events" #input events from CW

wait

aws $ENDPOINT sqs list-queues
aws $ENDPOINT sns list-topics

echo "SNS/SQS ready"
