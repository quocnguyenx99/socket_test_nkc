const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

(async () => {
  await prisma.user.upsert({
    where: { id: 1 },
    update: {},
    create: { id: 1, name: "Nguyễn Văn A", avatar: "/a.png" }
  });
  await prisma.user.upsert({
    where: { id: 2 },
    update: {},
    create: { id: 2, name: "Trần Thị B", avatar: "/b.png" }
  });
  console.log("Seeded users");
  process.exit(0);
})();
