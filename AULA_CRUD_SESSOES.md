# 📚 Aula Completa: CRUD de Sessões - Central do Mentor

## 📋 Índice
1. [Visão Geral](#visão-geral)
2. [Arquitetura do Sistema](#arquitetura-do-sistema)
3. [Estrutura do Banco de Dados](#estrutura-do-banco-de-dados)
4. [CREATE - Criar Sessão](#create---criar-sessão)
5. [READ - Ler Sessões](#read---ler-sessões)
6. [UPDATE - Atualizar Sessão](#update---atualizar-sessão)
7. [DELETE - Deletar Sessão](#delete---deletar-sessão)
8. [Funcionalidade Extra: JOIN - Inscrever-se em Sessão](#funcionalidade-extra-join---inscrever-se-em-sessão)
9. [Fluxo Completo Frontend-Backend](#fluxo-completo-frontend-backend)
10. [Validações e Regras de Negócio](#validações-e-regras-de-negócio)

---

## 🎯 Visão Geral

O CRUD de Sessões é o núcleo da aplicação **Central do Mentor**, permitindo que mentores criem, gerenciem e conduzam sessões de mentoria, enquanto aprendizes podem descobrir, filtrar e se inscrever em sessões disponíveis.

### Funcionalidades Principais:
- ✅ Criar sessões de mentoria com informações detalhadas
- ✅ Listar sessões com filtros avançados (status, mentor, paginação)
- ✅ Visualizar detalhes completos de uma sessão
- ✅ Atualizar informações de sessões existentes
- ✅ Deletar sessões (com validações de segurança)
- ✅ Inscrever-se em sessões públicas
- ✅ Gerenciar participantes e vagas disponíveis

---

## 🏗️ Arquitetura do Sistema

O sistema segue o padrão **MVC (Model-View-Controller)** com separação clara de responsabilidades:

```
backend/
├── src/ 
│   ├── controllers/        # Lógica de negócio (CRUD)
│   │   └── sessionController.js
│   ├── models/            # Acesso ao banco de dados
│   │   └── Session.js
│   ├── routes/            # Definição de rotas HTTP
│   │   └── sessionRoutes.js
│   ├── validators/         # Validação de dados de entrada
│   │   └── sessionValidator.js
│   └── config/
│       └── database.js     # Configuração do banco SQLite

frontend/
├── src/
│   ├── services/          # Chamadas à API
│   │   └── sessionService.ts
│   ├── pages/             # Componentes de página
│   │   ├── SessionsPage.tsx
│   │   └── SessionDetailPage.tsx
│   └── types/             # Tipos TypeScript
│       └── index.ts
```

---

## 💾 Estrutura do Banco de Dados

### Tabela Principal: `sessions`

**Localização:** `backend/src/config/database.js` (linhas 124-147)

```sql
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,                    -- UUID da sessão
  mentorId TEXT NOT NULL,                 -- FK para mentors
  menteeId TEXT,                          -- FK para mentees (opcional)
  title TEXT NOT NULL,                    -- Título da sessão
  description TEXT,                       -- Descrição detalhada
  topic TEXT,                             -- Tópico/categoria
  scheduledAt DATETIME NOT NULL,          -- Data/hora agendada
  duration INTEGER NOT NULL,               -- Duração em minutos
  maxParticipants INTEGER,                 -- Máximo de participantes (NULL = ilimitado)
  currentParticipants INTEGER DEFAULT 0,   -- Participantes atuais
  status TEXT CHECK(status IN ('scheduled', 'in-progress', 'completed', 'cancelled', 'upcoming', 'live')),
  meetingLink TEXT,                       -- URL da reunião online
  notes TEXT,                             -- Notas do mentor
  rating REAL,                            -- Avaliação média
  feedback TEXT,                          -- Feedback geral
  hasDocuments INTEGER DEFAULT 0,         -- Flag de documentos disponíveis
  createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
  updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (mentorId) REFERENCES mentors(id) ON DELETE CASCADE,
  FOREIGN KEY (menteeId) REFERENCES mentees(id) ON DELETE SET NULL
)
```

### Tabelas Relacionadas:

1. **`session_requirements`** - Requisitos da sessão (linhas 149-157)
   - Armazena lista de requisitos necessários para participar

2. **`session_objectives`** - Objetivos de aprendizado (linhas 159-167)
   - Armazena objetivos que serão alcançados na sessão

3. **`session_participants`** - Participantes inscritos (linhas 169-180)
   - Relaciona usuários inscritos em sessões públicas
   - Contém constraint UNIQUE(sessionId, userId) para evitar duplicatas

---

## ➕ CREATE - Criar Sessão

### 📍 Localização dos Arquivos

**Backend:**
- **Controller:** `backend/src/controllers/sessionController.js` (linhas 143-220)
- **Model:** `backend/src/models/Session.js` (linhas 67-97)
- **Route:** `backend/src/routes/sessionRoutes.js` (linha 27)
- **Validator:** `backend/src/validators/sessionValidator.js` (linhas 21-107)

**Frontend:**
- **Service:** `frontend/src/services/sessionService.ts` (linhas 17-21)
- **Type:** `frontend/src/types/index.ts` (linhas 75-98)

### 🔗 Rota da API

```
POST /api/sessions
```

**Autenticação:** ✅ Requerida (apenas mentores ou admins)

**Middleware:** `authenticate` + `isMentor`

### 📝 Fluxo de Criação

#### 1. Validação de Entrada (`sessionValidator.js`)

```javascript:21:107:backend/src/validators/sessionValidator.js
export const validateCreateSession = [
  body('mentorId')
    .notEmpty()
    .withMessage('ID do mentor é obrigatório')
    .isUUID()
    .withMessage('ID do mentor deve ser um UUID válido'),
  
  body('title')
    .notEmpty()
    .withMessage('Título é obrigatório')
    .isLength({ min: 5, max: 200 })
    .withMessage('Título deve ter entre 5 e 200 caracteres')
    .trim(),
  
  body('description')
    .optional()
    .isLength({ max: 1000 })
    .withMessage('Descrição deve ter no máximo 1000 caracteres')
    .trim(),
  
  body('scheduledAt')
    .notEmpty()
    .withMessage('Data e hora agendada são obrigatórias')
    .isISO8601()
    .withMessage('Data deve estar no formato ISO 8601')
    .custom((value) => {
      const scheduledDate = new Date(value);
      const now = new Date();
      const minDate = new Date(now.getTime() + 6 * 60 * 60 * 1000); // 6 horas
      
      if (scheduledDate < minDate) {
        throw new Error('A sessão deve ser agendada com no mínimo 6 horas de antecedência');
      }
      
      return true;
    }),
  
  body('duration')
    .notEmpty()
    .withMessage('Duração é obrigatória')
    .isInt({ min: 15, max: 480 })
    .withMessage('Duração deve ser entre 15 e 480 minutos (8 horas)'),
  
  // ... mais validações
]
```

**Validações Aplicadas:**
- ✅ `mentorId` deve ser UUID válido
- ✅ `title` entre 5-200 caracteres
- ✅ `description` máximo 1000 caracteres
- ✅ `scheduledAt` mínimo 6 horas de antecedência
- ✅ `duration` entre 15-480 minutos
- ✅ `maxParticipants` entre 1-1000 (opcional)
- ✅ `requirements` e `objectives` máximo 10 itens cada

#### 2. Controller - Lógica de Negócio (`sessionController.js`)

```javascript:143:220:backend/src/controllers/sessionController.js
export const createSession = async (req, res) => {
  try {
    const { 
      mentorId, title, scheduledAt, duration, maxParticipants, 
      description, topic, requirements, objectives, meetingLink
    } = req.body;

    // Verificar se mentor existe
    const mentor = await Mentor.findById(mentorId);
    if (!mentor) {
      return res.status(404).json({ 
        success: false, 
        message: 'Mentor não encontrado' 
      });
    }

    // Verificar permissão (apenas o próprio mentor ou admin)
    if (mentor.userId !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ 
        success: false, 
        message: 'Você não tem permissão para criar sessões para este mentor' 
      });
    }

    // Validar data (mínimo 6 horas de antecedência)
    const scheduledDate = new Date(scheduledAt);
    const now = new Date();
    const minDate = new Date(now.getTime() + 6 * 60 * 60 * 1000);
    
    if (scheduledDate < minDate) {
      return res.status(400).json({
        success: false,
        message: 'A sessão deve ser agendada com no mínimo 6 horas de antecedência'
      });
    }

    const sessionId = randomUUID();

    await Session.create({
      id: sessionId,
      mentorId,
      title: title.trim(),
      description: description?.trim() || '',
      topic: topic?.trim() || '',
      scheduledAt,
      duration: parseInt(duration),
      maxParticipants: maxParticipants ? parseInt(maxParticipants) : null,
      requirements: requirements || [],
      objectives: objectives || [],
      status: 'scheduled',
      meetingLink: meetingLink || null
    });

    // Buscar sessão criada para retornar dados completos
    const createdSession = await Session.findById(sessionId);

    res.status(201).json({ 
      success: true, 
      message: 'Sessão criada com sucesso', 
      data: createdSession
    });
  } catch (error) {
    console.error('Erro ao criar sessão:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Erro ao criar sessão', 
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};
```

**Regras de Negócio:**
1. ✅ Mentor deve existir no banco
2. ✅ Apenas o próprio mentor ou admin pode criar sessão
3. ✅ Data mínima: 6 horas de antecedência
4. ✅ Status inicial: `'scheduled'`
5. ✅ `currentParticipants` inicia em 0

#### 3. Model - Persistência no Banco (`Session.js`)

```javascript:67:97:backend/src/models/Session.js
static async create(sessionData) {
  const {
    id, mentorId, menteeId, title, description, topic,
    scheduledAt, duration, maxParticipants, status,
    meetingLink, requirements, objectives
  } = sessionData;

  // Inserir sessão principal
  await db(`INSERT INTO sessions (id, mentorId, menteeId, title, description, topic, scheduledAt, duration, maxParticipants, currentParticipants, status, meetingLink)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(
      id, mentorId, menteeId || null, title, description || '',
      topic || '', scheduledAt, duration, maxParticipants || null,
      0, status || 'scheduled', meetingLink || null
    );

  // Inserir requirements (tabela relacionada)
  if (requirements && Array.isArray(requirements)) {
    for (let req of requirements) {
      await db('INSERT INTO session_requirements (sessionId, requirement) VALUES (?, ?)').run(id, req);
    }
  }

  // Inserir objectives (tabela relacionada)
  if (objectives && Array.isArray(objectives)) {
    for (let obj of objectives) {
      await db('INSERT INTO session_objectives (sessionId, objective) VALUES (?, ?)').run(id, obj);
    }
  }

  return { id };
}
```

**Operações no Banco:**
1. ✅ INSERT na tabela `sessions`
2. ✅ INSERT múltiplos em `session_requirements` (se houver)
3. ✅ INSERT múltiplos em `session_objectives` (se houver)

### 📤 Exemplo de Requisição

```json
POST /api/sessions
Headers: {
  "Authorization": "Bearer <token>",
  "Content-Type": "application/json"
}
Body: {
  "mentorId": "8e778640-aac6-4a6c-a6ad-1bfed3916941",
  "title": "React Avançado: Hooks e Performance",
  "description": "Aprenda técnicas avançadas de React...",
  "topic": "Desenvolvimento Web",
  "scheduledAt": "2025-01-20T14:00:00Z",
  "duration": 90,
  "maxParticipants": 25,
  "requirements": ["Conhecimento básico de React", "Node.js instalado"],
  "objectives": ["Entender hooks customizados", "Otimizar performance"],
  "meetingLink": "https://meet.google.com/abc-defg-hij"
}
```

### 📥 Exemplo de Resposta

```json
{
  "success": true,
  "message": "Sessão criada com sucesso",
  "data": {
    "id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
    "mentorId": "8e778640-aac6-4a6c-a6ad-1bfed3916941",
    "title": "React Avançado: Hooks e Performance",
    "status": "scheduled",
    "currentParticipants": 0,
    "maxParticipants": 25,
    "requirements": ["Conhecimento básico de React", "Node.js instalado"],
    "objectives": ["Entender hooks customizados", "Otimizar performance"],
    "createdAt": "2025-01-19T10:00:00Z"
  }
}
```

---

## 📖 READ - Ler Sessões

### 📍 Localização dos Arquivos

**Backend:**
- **Controller:** `backend/src/controllers/sessionController.js`
  - Listar todas: linhas 16-63
  - Buscar por ID: linhas 74-119
- **Model:** `backend/src/models/Session.js`
  - `findAll`: linhas 28-60
  - `findById`: linhas 10-21
- **Routes:** `backend/src/routes/sessionRoutes.js`
  - GET `/`: linha 23
  - GET `/:id`: linha 24

**Frontend:**
- **Service:** `frontend/src/services/sessionService.ts`
  - `getAll`: linhas 6-9
  - `getById`: linhas 12-15
- **Pages:**
  - Listagem: `frontend/src/pages/SessionsPage.tsx`
  - Detalhes: `frontend/src/pages/SessionDetailPage.tsx`

### 🔗 Rotas da API

```
GET /api/sessions              # Listar todas as sessões
GET /api/sessions/:id          # Buscar sessão específica
```

**Autenticação:** ⚠️ Opcional (usa `optionalAuthenticate` para mostrar `isEnrolled`)

### 📝 1. Listar Todas as Sessões

#### Controller (`sessionController.js`)

```javascript:16:63:backend/src/controllers/sessionController.js
export const getAllSessions = async (req, res) => {
  try {
    const { status, mentorId, limit = 50, offset = 0 } = req.query;
    
    const sessions = await Session.findAll({ 
      status, 
      mentorId, 
      limit: Math.min(parseInt(limit) || 50, 100), 
      offset: parseInt(offset) || 0 
    });

    // Adicionar isEnrolled para cada sessão (se usuário autenticado)
    if (req.user) {
      const sessionsWithEnrollment = await Promise.all(
        sessions.map(async (session) => {
          const isEnrolled = await Session.isUserEnrolled(session.id, req.user.id);
          return { ...session, isEnrolled };
        })
      );
      return res.json({ 
        success: true, 
        data: sessionsWithEnrollment,
        count: sessionsWithEnrollment.length,
        pagination: {
          limit: parseInt(limit) || 50,
          offset: parseInt(offset) || 0
        }
      });
    }

    res.json({ 
      success: true, 
      data: sessions,
      count: sessions.length,
      pagination: {
        limit: parseInt(limit) || 50,
        offset: parseInt(offset) || 0
      }
    });
  } catch (error) {
    console.error('Erro ao buscar sessões:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Erro ao buscar sessões', 
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};
```

**Query Parameters:**
- `status`: Filtrar por status (`scheduled`, `upcoming`, `live`, `completed`, `cancelled`)
- `mentorId`: Filtrar por mentor específico (UUID)
- `limit`: Limite de resultados (padrão: 50, máximo: 100)
- `offset`: Offset para paginação (padrão: 0)

**Funcionalidades:**
- ✅ Filtros dinâmicos por status e mentor
- ✅ Paginação com limit/offset
- ✅ Se usuário autenticado, adiciona `isEnrolled` em cada sessão

#### Model - Busca no Banco (`Session.js`)

```javascript:28:60:backend/src/models/Session.js
static async findAll(filters = {}) {
  const { status, mentorId, menteeId, limit = 50, offset = 0 } = filters;

  let query = 'SELECT * FROM sessions WHERE 1=1';
  const params = [];

  if (status) {
    query += ' AND status = ?';
    params.push(status);
  }
  if (mentorId) {
    query += ' AND mentorId = ?';
    params.push(mentorId);
  }
  if (menteeId) {
    query += ' AND menteeId = ?';
    params.push(menteeId);
  }

  query += ' ORDER BY scheduledAt DESC LIMIT ? OFFSET ?';
  params.push(parseInt(limit), parseInt(offset));

  const sessions = await db(query).all(...params);

  // Buscar requirements e objectives para cada sessão
  for (let session of sessions) {
    session.requirements = (await db('SELECT requirement FROM session_requirements WHERE sessionId = ?').all(session.id)).map(r => r.requirement);
    session.objectives = (await db('SELECT objective FROM session_objectives WHERE sessionId = ?').all(session.id)).map(o => o.objective);
    session.hasDocuments = session.hasDocuments === 1;
  }

  return sessions;
}
```

**Operações SQL:**
1. ✅ SELECT com filtros dinâmicos
2. ✅ ORDER BY `scheduledAt DESC` (mais recentes primeiro)
3. ✅ JOIN implícito com `session_requirements` e `session_objectives`
4. ✅ Conversão de `hasDocuments` (INTEGER → BOOLEAN)

### 📝 2. Buscar Sessão por ID

#### Controller (`sessionController.js`)

```javascript:74:119:backend/src/controllers/sessionController.js
export const getSessionById = async (req, res) => {
  try {
    const { id } = req.params;
    const session = await Session.findById(id);
    
    if (!session) {
      return res.status(404).json({ 
        success: false, 
        message: 'Sessão não encontrada',
        data: null
      });
    }

    // Buscar informações do mentor
    const mentor = await Mentor.findById(session.mentorId);
    const mentorInfo = mentor ? {
      id: mentor.id,
      name: mentor.name,
      avatar: mentor.avatar,
      profileImageUrl: mentor.profileImageUrl,
      bio: mentor.bio
    } : null;

    // Verificar se usuário está inscrito (se autenticado)
    let isEnrolled = false;
    if (req.user) {
      isEnrolled = await Session.isUserEnrolled(id, req.user.id);
    }

    res.json({ 
      success: true, 
      data: { 
        ...session, 
        isEnrolled,
        mentor: mentorInfo
      } 
    });
  } catch (error) {
    console.error('Erro ao buscar sessão:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Erro ao buscar sessão', 
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};
```

**Funcionalidades:**
- ✅ Busca sessão por UUID
- ✅ Retorna 404 se não encontrada
- ✅ Inclui dados do mentor
- ✅ Adiciona `isEnrolled` se usuário autenticado

#### Model (`Session.js`)

```javascript:10:21:backend/src/models/Session.js
static async findById(id) {
  const session = await db('SELECT * FROM sessions WHERE id = ?').get(id);

  if (session) {
    session.requirements = (await db('SELECT requirement FROM session_requirements WHERE sessionId = ?').all(id)).map(r => r.requirement);
    session.objectives = (await db('SELECT objective FROM session_objectives WHERE sessionId = ?').all(id)).map(o => o.objective);
    session.documents = (await db('SELECT id FROM documents WHERE sessionId = ?').all(id)).map(d => d.id);
    session.hasDocuments = session.hasDocuments === 1;
  }

  return session;
}
```

**Operações SQL:**
1. ✅ SELECT na tabela `sessions`
2. ✅ SELECT em `session_requirements`
3. ✅ SELECT em `session_objectives`
4. ✅ SELECT em `documents` (IDs dos documentos)

### 📤 Exemplo de Requisição

```bash
# Listar todas as sessões
GET /api/sessions?status=upcoming&limit=10&offset=0

# Buscar sessão específica
GET /api/sessions/a1b2c3d4-e5f6-7890-abcd-ef1234567890
```

### 📥 Exemplo de Resposta

```json
{
  "success": true,
  "data": [
    {
      "id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
      "mentorId": "8e778640-aac6-4a6c-a6ad-1bfed3916941",
      "title": "React Avançado: Hooks e Performance",
      "description": "Aprenda técnicas avançadas...",
      "status": "upcoming",
      "scheduledAt": "2025-01-20T14:00:00Z",
      "duration": 90,
      "currentParticipants": 5,
      "maxParticipants": 25,
      "requirements": ["Conhecimento básico de React"],
      "objectives": ["Entender hooks customizados"],
      "isEnrolled": false,
      "mentor": {
        "id": "8e778640-aac6-4a6c-a6ad-1bfed3916941",
        "name": "João Silva",
        "bio": "Desenvolvedor Full Stack..."
      }
    }
  ],
  "count": 1,
  "pagination": {
    "limit": 10,
    "offset": 0
  }
}
```

---

## ✏️ UPDATE - Atualizar Sessão

### 📍 Localização dos Arquivos

**Backend:**
- **Controller:** `backend/src/controllers/sessionController.js` (linhas 243-318)
- **Model:** `backend/src/models/Session.js` (linhas 105-112)
- **Route:** `backend/src/routes/sessionRoutes.js` (linha 28)
- **Validator:** `backend/src/validators/sessionValidator.js` (linhas 112-172)

**Frontend:**
- **Service:** `frontend/src/services/sessionService.ts` (linhas 24-27)

### 🔗 Rota da API

```
PUT /api/sessions/:id
```

**Autenticação:** ✅ Requerida (mentor dono da sessão ou admin)

### 📝 Fluxo de Atualização

#### 1. Validação (`sessionValidator.js`)

```javascript:112:172:backend/src/validators/sessionValidator.js
export const validateUpdateSession = [
  param('id')
    .isUUID()
    .withMessage('ID da sessão deve ser um UUID válido'),
  
  body('title')
    .optional()
    .isLength({ min: 5, max: 200 })
    .withMessage('Título deve ter entre 5 e 200 caracteres')
    .trim(),
  
  body('scheduledAt')
    .optional()
    .isISO8601()
    .withMessage('Data deve estar no formato ISO 8601')
    .custom((value) => {
      const scheduledDate = new Date(value);
      const now = new Date();
      const minDate = new Date(now.getTime() + 6 * 60 * 60 * 1000);
      
      if (scheduledDate < minDate) {
        throw new Error('A sessão deve ser agendada com no mínimo 6 horas de antecedência');
      }
      
      return true;
    }),
  
  body('status')
    .optional()
    .isIn(['scheduled', 'in-progress', 'completed', 'cancelled', 'upcoming', 'live'])
    .withMessage('Status inválido'),
  
  // ... mais validações opcionais
]
```

**Validações:**
- ✅ Todos os campos são opcionais (atualização parcial)
- ✅ Mesmas regras de validação do CREATE
- ✅ Status deve ser um dos valores permitidos

#### 2. Controller (`sessionController.js`)

```javascript:243:318:backend/src/controllers/sessionController.js
export const updateSession = async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description, scheduledAt, duration, status, topic, maxParticipants, meetingLink } = req.body;

    // Buscar sessão
    const session = await Session.findById(id);
    if (!session) {
      return res.status(404).json({ 
        success: false, 
        message: 'Sessão não encontrada' 
      });
    }

    // Verificar permissão
    const mentor = await Mentor.findById(session.mentorId);
    if (mentor.userId !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ 
        success: false, 
        message: 'Você não tem permissão para atualizar esta sessão' 
      });
    }

    // Validar nova data se fornecida
    if (scheduledAt) {
      const scheduledDate = new Date(scheduledAt);
      const now = new Date();
      const minDate = new Date(now.getTime() + 6 * 60 * 60 * 1000);
      
      if (scheduledDate < minDate) {
        return res.status(400).json({
          success: false,
          message: 'A sessão deve ser agendada com no mínimo 6 horas de antecedência'
        });
      }
    }

    // Validar status se fornecido
    if (status && !['scheduled', 'in-progress', 'completed', 'cancelled', 'upcoming', 'live'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status inválido'
      });
    }

    // Preparar dados para atualização
    const updateData = {
      title: title?.trim() || session.title,
      description: description?.trim() !== undefined ? description.trim() : session.description,
      topic: topic?.trim() !== undefined ? topic.trim() : session.topic,
      scheduledAt: scheduledAt || session.scheduledAt,
      duration: duration ? parseInt(duration) : session.duration,
      status: status || session.status,
      maxParticipants: maxParticipants !== undefined ? parseInt(maxParticipants) : session.maxParticipants,
      meetingLink: meetingLink !== undefined ? meetingLink : session.meetingLink
    };

    await Session.update(id, updateData);

    // Buscar sessão atualizada
    const updatedSession = await Session.findById(id);

    res.json({ 
      success: true, 
      message: 'Sessão atualizada com sucesso',
      data: updatedSession
    });
  } catch (error) {
    console.error('Erro ao atualizar sessão:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Erro ao atualizar sessão', 
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};
```

**Regras de Negócio:**
1. ✅ Sessão deve existir
2. ✅ Apenas mentor dono ou admin pode atualizar
3. ✅ Atualização parcial (apenas campos enviados são atualizados)
4. ✅ Validação de data mantém regra de 6 horas
5. ✅ Status validado contra valores permitidos

#### 3. Model (`Session.js`)

```javascript:105:112:backend/src/models/Session.js
static async update(id, sessionData) {
  const { title, description, topic, scheduledAt, duration, status, meetingLink, maxParticipants } = sessionData;

  await db(`UPDATE sessions
    SET title = ?, description = ?, topic = ?, scheduledAt = ?, duration = ?, status = ?, meetingLink = ?, maxParticipants = ?, updatedAt = CURRENT_TIMESTAMP
    WHERE id = ?`)
    .run(title, description, topic, scheduledAt, duration, status, meetingLink, maxParticipants, id);
}
```

**Operação SQL:**
- ✅ UPDATE na tabela `sessions`
- ✅ `updatedAt` atualizado automaticamente

### 📤 Exemplo de Requisição

```json
PUT /api/sessions/a1b2c3d4-e5f6-7890-abcd-ef1234567890
Headers: {
  "Authorization": "Bearer <token>",
  "Content-Type": "application/json"
}
Body: {
  "title": "React Avançado: Hooks e Performance (Atualizado)",
  "status": "upcoming",
  "maxParticipants": 30
}
```

### 📥 Exemplo de Resposta

```json
{
  "success": true,
  "message": "Sessão atualizada com sucesso",
  "data": {
    "id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
    "title": "React Avançado: Hooks e Performance (Atualizado)",
    "status": "upcoming",
    "maxParticipants": 30,
    "updatedAt": "2025-01-19T15:30:00Z"
  }
}
```

---

## 🗑️ DELETE - Deletar Sessão

### 📍 Localização dos Arquivos

**Backend:**
- **Controller:** `backend/src/controllers/sessionController.js` (linhas 333-378)
- **Model:** `backend/src/models/Session.js` (linhas 119-121)
- **Route:** `backend/src/routes/sessionRoutes.js` (linha 29)
- **Validator:** `backend/src/validators/sessionValidator.js` (linhas 188-194)

**Frontend:**
- **Service:** `frontend/src/services/sessionService.ts` (linhas 30-33)

### 🔗 Rota da API

```
DELETE /api/sessions/:id
```

**Autenticação:** ✅ Requerida (mentor dono da sessão ou admin)

### 📝 Fluxo de Exclusão

#### Controller (`sessionController.js`)

```javascript:333:378:backend/src/controllers/sessionController.js
export const deleteSession = async (req, res) => {
  try {
    const { id } = req.params;
    
    const session = await Session.findById(id);
    if (!session) {
      return res.status(404).json({ 
        success: false, 
        message: 'Sessão não encontrada' 
      });
    }

    // Verificar permissão
    const mentor = await Mentor.findById(session.mentorId);
    if (mentor.userId !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ 
        success: false, 
        message: 'Você não tem permissão para deletar esta sessão' 
      });
    }

    // Verificar se sessão já foi iniciada ou completada
    if (session.status === 'in-progress' || session.status === 'completed') {
      return res.status(400).json({
        success: false,
        message: 'Não é possível deletar uma sessão que já foi iniciada ou completada'
      });
    }

    // Deletar sessão (cascade delete remove requirements, objectives e participants)
    await Session.delete(id);

    res.json({ 
      success: true, 
      message: 'Sessão deletada com sucesso',
      data: { sessionId: id }
    });
  } catch (error) {
    console.error('Erro ao deletar sessão:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Erro ao deletar sessão', 
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};
```

**Regras de Negócio:**
1. ✅ Sessão deve existir
2. ✅ Apenas mentor dono ou admin pode deletar
3. ✅ **Não pode deletar** sessões `in-progress` ou `completed`
4. ✅ Cascade delete remove automaticamente:
   - `session_requirements`
   - `session_objectives`
   - `session_participants`
   - `documents` (via FK)

#### Model (`Session.js`)

```javascript:119:121:backend/src/models/Session.js
static async delete(id) {
  await db('DELETE FROM sessions WHERE id = ?').run(id);
}
```

**Operação SQL:**
- ✅ DELETE na tabela `sessions`
- ✅ Cascade delete automático via FOREIGN KEY constraints

### 📤 Exemplo de Requisição

```bash
DELETE /api/sessions/a1b2c3d4-e5f6-7890-abcd-ef1234567890
Headers: {
  "Authorization": "Bearer <token>"
}
```

### 📥 Exemplo de Resposta

```json
{
  "success": true,
  "message": "Sessão deletada com sucesso",
  "data": {
    "sessionId": "a1b2c3d4-e5f6-7890-abcd-ef1234567890"
  }
}
```

---

## 🎯 Funcionalidade Extra: JOIN - Inscrever-se em Sessão

### 📍 Localização dos Arquivos

**Backend:**
- **Controller:** `backend/src/controllers/sessionController.js` (linhas 397-502)
- **Model:** `backend/src/models/Session.js`
  - `addParticipant`: linhas 129-132
  - `isUserEnrolled`: linhas 140-143
- **Route:** `backend/src/routes/sessionRoutes.js` (linha 30)

**Frontend:**
- **Service:** `frontend/src/services/sessionService.ts` (linhas 36-39)
- **Pages:**
  - `SessionsPage.tsx`: função `handleJoinSession` (linhas 94-100)
  - `SessionDetailPage.tsx`: função `handleSubscribe` (linhas 140-170)

### 🔗 Rota da API

```
POST /api/sessions/:id/join
```

**Autenticação:** ✅ Requerida

### 📝 Fluxo de Inscrição

#### Controller (`sessionController.js`)

```javascript:397:502:backend/src/controllers/sessionController.js
export const joinSession = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Verificar se usuário está autenticado
    if (!req.user || !req.user.id) {
      return res.status(401).json({
        success: false,
        message: 'Você precisa estar autenticado para se inscrever em uma sessão'
      });
    }
    
    const session = await Session.findById(id);
    if (!session) {
      return res.status(404).json({ 
        success: false, 
        message: 'Sessão não encontrada' 
      });
    }

    // Verificar se sessão está em status válido para inscrição
    if (!['scheduled', 'upcoming'].includes(session.status)) {
      return res.status(400).json({
        success: false,
        message: `Não é possível se inscrever em uma sessão com status "${session.status}". Apenas sessões agendadas ou próximas aceitam inscrições.`
      });
    }

    // Verificar se sessão aceita inscrições
    if (!session.maxParticipants || session.maxParticipants === 0) {
      return res.status(400).json({ 
        success: false, 
        message: 'Esta sessão não aceita inscrições' 
      });
    }

    // Verificar se sessão está cheia
    if (session.currentParticipants >= session.maxParticipants) {
      return res.status(400).json({ 
        success: false, 
        message: 'Sessão cheia. Não há vagas disponíveis.' 
      });
    }

    // Verificar se usuário já está inscrito
    const isEnrolled = await Session.isUserEnrolled(id, req.user.id);
    if (isEnrolled) {
      return res.status(400).json({ 
        success: false, 
        message: 'Você já está inscrito nesta sessão' 
      });
    }

    // Verificar se usuário não é o mentor da sessão
    const mentor = await Mentor.findById(session.mentorId);
    if (mentor && mentor.userId === req.user.id) {
      return res.status(400).json({
        success: false,
        message: 'O mentor não pode se inscrever em sua própria sessão'
      });
    }

    // Inscrever usuário
    await Session.addParticipant(id, req.user.id);

    // Buscar sessão atualizada
    const updatedSession = await Session.findById(id);

    res.json({ 
      success: true, 
      message: 'Inscrição realizada com sucesso',
      data: {
        sessionId: id,
        currentParticipants: updatedSession.currentParticipants,
        maxParticipants: updatedSession.maxParticipants,
        isEnrolled: true
      }
    });
  } catch (error) {
    console.error('[joinSession] Erro ao inscrever-se na sessão:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Erro ao se inscrever na sessão', 
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};
```

**Validações:**
1. ✅ Usuário autenticado
2. ✅ Sessão existe
3. ✅ Status deve ser `scheduled` ou `upcoming`
4. ✅ Sessão deve aceitar participantes (`maxParticipants > 0`)
5. ✅ Sessão não pode estar cheia
6. ✅ Usuário não pode estar já inscrito
7. ✅ Mentor não pode se inscrever na própria sessão

#### Model - Adicionar Participante (`Session.js`)

```javascript:129:132:backend/src/models/Session.js
static async addParticipant(sessionId, userId) {
  await db('INSERT INTO session_participants (sessionId, userId) VALUES (?, ?)').run(sessionId, userId);
  await db('UPDATE sessions SET currentParticipants = currentParticipants + 1 WHERE id = ?').run(sessionId);
}
```

**Operações SQL:**
1. ✅ INSERT em `session_participants`
2. ✅ UPDATE incrementando `currentParticipants` na tabela `sessions`

#### Model - Verificar Inscrição (`Session.js`)

```javascript:140:143:backend/src/models/Session.js
static async isUserEnrolled(sessionId, userId) {
  const result = await db('SELECT id FROM session_participants WHERE sessionId = ? AND userId = ?').get(sessionId, userId);
  return !!result;
}
```

**Operação SQL:**
- ✅ SELECT para verificar existência do registro

### 📤 Exemplo de Requisição

```bash
POST /api/sessions/a1b2c3d4-e5f6-7890-abcd-ef1234567890/join
Headers: {
  "Authorization": "Bearer <token>"
}
```

### 📥 Exemplo de Resposta

```json
{
  "success": true,
  "message": "Inscrição realizada com sucesso",
  "data": {
    "sessionId": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
    "currentParticipants": 6,
    "maxParticipants": 25,
    "isEnrolled": true
  }
}
```

---

## 🔄 Fluxo Completo Frontend-Backend

### Exemplo: Listar Sessões e Inscrever-se

#### 1. Frontend - Buscar Sessões (`SessionsPage.tsx`)

```typescript:53:79:frontend/src/pages/SessionsPage.tsx
useEffect(() => {
  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);

      // Buscar sessões com filtro opcional por mentorId
      const sessionsResponse = await sessionService.getAll({
        status: filterStatus === 'all' ? undefined : filterStatus,
        mentorId: selectedMentorId || undefined
      });

      // Buscar mentores
      const mentorsResponse = await mentorService.getAll();

      setSessions(sessionsResponse.data || []);
      setMentors(mentorsResponse.data || []);
    } catch (err: any) {
      console.error('Erro ao buscar dados:', err);
      setError('Erro ao carregar sessões. Verifique se o backend está rodando.');
    } finally {
      setLoading(false);
    }
  };

  fetchData();
}, [filterStatus, selectedMentorId]);
```

#### 2. Frontend Service - Chamada à API (`sessionService.ts`)

```typescript:6:9:frontend/src/services/sessionService.ts
async getAll(params?: { status?: string; mentorId?: string; limit?: number; offset?: number }) {
  const response = await api.get(API_ENDPOINTS.SESSIONS, { params });
  return response.data;
}
```

#### 3. Backend Route - Roteamento (`sessionRoutes.js`)

```javascript:23:23:backend/src/routes/sessionRoutes.js
router.get('/', validateListSessions, optionalAuthenticate, getAllSessions);
```

#### 4. Backend Controller - Processamento (`sessionController.js`)

```javascript:16:63:backend/src/controllers/sessionController.js
export const getAllSessions = async (req, res) => {
  // ... código já mostrado anteriormente
}
```

#### 5. Backend Model - Consulta ao Banco (`Session.js`)

```javascript:28:60:backend/src/models/Session.js
static async findAll(filters = {}) {
  // ... código já mostrado anteriormente
}
```

#### 6. Frontend - Inscrever-se (`SessionDetailPage.tsx`)

```typescript:140:170:frontend/src/pages/SessionDetailPage.tsx
const handleSubscribe = async () => {
  if (!id || !user) {
    setJoinError('Você precisa estar logado para se inscrever');
    return;
  }

  try {
    setIsJoining(true);
    setJoinError(null);

    const response = await sessionService.join(id);

    if (response.success) {
      setIsSubscribed(true);
      setShowSuccessModal(true);
      
      // Atualizar sessão para refletir novo número de participantes
      const updatedSession = await sessionService.getById(id);
      setSession(updatedSession.data);
      
      setTimeout(() => setShowSuccessModal(false), 3000);
    } else {
      setJoinError(response.message || 'Erro ao se inscrever na sessão');
    }
  } catch (error: any) {
    console.error('Erro ao se inscrever:', error);
    setJoinError(error.response?.data?.message || 'Erro ao se inscrever na sessão');
  } finally {
    setIsJoining(false);
  }
};
```

---

## ✅ Validações e Regras de Negócio

### Validações de Entrada

**Localização:** `backend/src/validators/sessionValidator.js`

| Campo | Regras | Localização |
|-------|--------|-------------|
| `mentorId` | UUID válido, obrigatório | Linha 22-26 |
| `title` | 5-200 caracteres, obrigatório | Linha 28-33 |
| `description` | Máx 1000 caracteres, opcional | Linha 35-39 |
| `scheduledAt` | ISO 8601, mínimo 6h antecedência | Linha 47-66 |
| `duration` | 15-480 minutos, obrigatório | Linha 68-72 |
| `maxParticipants` | 1-1000, opcional | Linha 74-77 |
| `requirements` | Máx 10 itens, opcional | Linha 84-93 |
| `objectives` | Máx 10 itens, opcional | Linha 95-104 |

### Regras de Negócio

| Regra | Localização | Descrição |
|-------|------------|-----------|
| **Permissão CREATE** | `sessionController.js:168` | Apenas mentor dono ou admin |
| **Antecedência mínima** | `sessionController.js:178` | 6 horas antes do agendamento |
| **Permissão UPDATE** | `sessionController.js:259` | Apenas mentor dono ou admin |
| **Permissão DELETE** | `sessionController.js:347` | Apenas mentor dono ou admin |
| **Restrição DELETE** | `sessionController.js:355` | Não pode deletar `in-progress` ou `completed` |
| **Status JOIN** | `sessionController.js:429` | Apenas `scheduled` ou `upcoming` |
| **Vagas disponíveis** | `sessionController.js:446` | Verifica `currentParticipants < maxParticipants` |
| **Duplicidade JOIN** | `sessionController.js:455` | Verifica se já está inscrito |
| **Mentor JOIN** | `sessionController.js:466` | Mentor não pode se inscrever na própria sessão |

### Status da Sessão

| Status | Descrição | Quando Usar |
|--------|-----------|-------------|
| `scheduled` | Agendada (padrão) | Sessão criada, ainda não iniciada |
| `upcoming` | Próxima | Sessão próxima de começar |
| `live` | Ao vivo | Sessão em andamento |
| `in-progress` | Em progresso | Sessão iniciada |
| `completed` | Concluída | Sessão finalizada |
| `cancelled` | Cancelada | Sessão cancelada |

---

## 📊 Resumo das Operações CRUD

| Operação | Método HTTP | Rota | Autenticação | Validações |
|----------|-------------|------|--------------|------------|
| **CREATE** | POST | `/api/sessions` | ✅ Mentor/Admin | UUID, tamanhos, datas |
| **READ (List)** | GET | `/api/sessions` | ⚠️ Opcional | Query params |
| **READ (One)** | GET | `/api/sessions/:id` | ⚠️ Opcional | UUID param |
| **UPDATE** | PUT | `/api/sessions/:id` | ✅ Mentor/Admin | UUID, campos opcionais |
| **DELETE** | DELETE | `/api/sessions/:id` | ✅ Mentor/Admin | UUID, status válido |
| **JOIN** | POST | `/api/sessions/:id/join` | ✅ Usuário | UUID, vagas, status |

---

## 🎓 Conclusão

O CRUD de Sessões implementa uma solução completa e robusta para gerenciamento de sessões de mentoria, com:

✅ **Validações rigorosas** em todas as camadas  
✅ **Segurança** com autenticação e autorização  
✅ **Regras de negócio** bem definidas  
✅ **Integridade referencial** via FOREIGN KEY  
✅ **Cascade delete** para manter consistência  
✅ **Filtros e paginação** para performance  
✅ **Tratamento de erros** consistente  
✅ **Separação de responsabilidades** (MVC)  

Este CRUD demonstra boas práticas de desenvolvimento backend, incluindo validação de dados, tratamento de erros, segurança e organização de código.

---

**Desenvolvido para:** Central do Mentor  
**Data:** Janeiro 2025  
**Tecnologias:** Node.js, Express, SQLite3, React, TypeScript

