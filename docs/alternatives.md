# Alternatives and scope

AgentCheckup overlaps with several useful categories but answers a narrower
question.

- Provider-native doctor commands can deeply diagnose one runtime. AgentCheckup
  provides one cross-runtime evidence vocabulary without invoking those deeper
  commands in v0.1.
- Session browsers help search and resume conversations. AgentCheckup does not
  open conversation bodies.
- Token/cost dashboards explain spend. AgentCheckup reports storage and state
  evidence, not model usage or cost.
- Agent observability platforms collect live traces. AgentCheckup is local,
  one-shot, offline, and has no daemon or telemetry.

The project is complementary to native tools. A finding should point to the
provider's documented next step while staying honest about what this scan did
and did not prove.
