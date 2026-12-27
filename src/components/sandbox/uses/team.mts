const team = await client.teams.create({ name: "Eclipse map" });
await client.teams.invite(team.id, { email: "mina@example.com", role: "member" });

const box = await client.create({ name: "Eclipse map", teamId: team.id });
