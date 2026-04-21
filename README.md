# 🌌 Nexus Notes & Todos

![UI Preview](./hero.png)

Welcome to **Nexus** — a highly modernized, secure, and fully containerized To-Do and Notes application. Built with a sleek dark-mode aesthetic, glowing neon accents, and heavy use of smooth glassmorphism, Nexus gives you a premium workspace to organize your life.

## ✨ Key Features

- 👤 **Granular User Isolation**: Only access the tasks and notes that belong directly to you. Your data is 100% private.
- 🛡️ **Zero-Trust Registration**: Anybody can click "register", but they are locked out in a `pending` state until an Administrator actively approves the account. 
- 👑 **Admin Control Center**: Built-in Admin dashboard (default login: `admin` / `admin`) where you can effortlessly approve pending users, view the global activity feed cross-account, and delete users or direct-create roles.
- 💾 **Indestructible Storage**: Uses `better-sqlite3` integrated safely into Docker Volumes. You can reset, delete, or reboot the container over 100 times, and your database will remain perfectly persistent!
- 🎨 **Glassmorphism UI**: Beautiful, lightweight Vanilla JS structure taking inspiration from the finest modern UI/UX workflows—no massive bundled JS frameworks, just pure speed.

---

## 🚀 Easy Deployment

Nexus is specifically engineered to be deployable within seconds across **Portainer**, **Dockge**, and standard **Docker Compose**.

### 🐳 Portainer & Dockge Instructions

Are you using a visual tool like Portainer or Dockge? Deploying is heavily streamlined:

1. Open **Portainer** -> **Stacks** -> **Add Stack**. (Or in **Dockge**, click **Deploy New Stack**).
2. Name your stack `nexus_stack`.
3. In the Web Editor, completely paste the following Compose file natively:

```yaml
version: '3.8'

services:
  todoapp:
    build: .
    container_name: nexus_todo_v5
    restart: unless-stopped
    ports:
      - "3090:3090"
    environment:
      - PORT=3090
      - DB_PATH=/app/data/app.db
    volumes:
      - todoapp_data:/app/data

volumes:
  todoapp_data: # Crucial for 100% persistent data resilience
```
4. Click **Deploy / Start**. Your interface is instantly available on **Port 3090**!

### 💻 Standard Local Docker Compose

If you are a terminal native user, simply enter the project directory and unleash the stack:

```bash
# Enter directory
cd c:\google apps\todoappv5

# Spin up in detached mode
docker-compose up -d
```

---

## 🔒 Security & Admin Details

> [!WARNING]  
> Security is tight by design. Be aware of the default configurations.

| Target | Description | Details |
|--------|-------------|---------|
| **DB Location** | Inside Container Mount | `/app/data/app.db` mapped strictly to Host Volume |
| **Admin Seed** | The very first account generated natively by scripts. | Username: `admin` <br/> Password: `admin` |
| **Port Mapping** | The socket Docker opens natively. | Ext `3090` -> Int `3090` |

If you ever decide to reset the system, simply manually clear the `todoapp_data` docker volume, and the application will cleanly seed itself from scratch again!

## ⚙️ Tech Stack Breakdown

- **Node.js 18 (Alpine base)**: Extremely thin underlying server framework.
- **Express / bcrypt / Session**: Robust auth logic structure.
- **better-sqlite3**: Blazing fast synchronous database layer designed directly into the Alpine image with `python3` and `make` C++ bindings included automatically.

Built with passion and styled to wow! 🎉
