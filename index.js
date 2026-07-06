

import express from 'express'
import { Sequelize, DataTypes } from 'sequelize'
import cors from 'cors'
import { ApolloServer } from '@apollo/server'
import { expressMiddleware } from '@as-integrations/express4'

const app = express()


const sequelize = new Sequelize({
  dialect: 'sqlite',
  storage: './database.sqlite',
  logging: false                
})

const Categoria = sequelize.define('Categoria', {
  nombre: { type: DataTypes.STRING, allowNull: false, unique: true }
})


const Producto = sequelize.define('Producto', {
  nombre: { type: DataTypes.STRING, allowNull: false },
  precio: { type: DataTypes.FLOAT, allowNull: false },
  stock:  { type: DataTypes.INTEGER, defaultValue: 0 }
})


Categoria.hasMany(Producto, { foreignKey: 'categoriaId', as: 'productos' })
Producto.belongsTo(Categoria, { foreignKey: 'categoriaId', as: 'categoria' })


const typeDefs = `#graphql
  type Categoria {
    id: ID!
    nombre: String!
    productos: [Producto!]! # Relación: Una categoría contiene muchos productos
  }

  type Producto {
    id: ID!
    nombre: String!
    precio: Float!
    stock: Int!
    categoria: Categoria!   # Relación: Un producto pertenece a una categoría
  }

  type Query {
    # Consultas de Categorías
    categorias: [Categoria!]!
    categoria(id: ID!): Categoria

    # Consultas de Productos (Soporta filtro opcional por precio mínimo)
    productos(minPrecio: Float): [Producto!]! 
    producto(id: ID!): Producto
  }

  type Mutation {
    # Mutaciones para agregar datos relacionales
    crearCategoria(nombre: String!): Categoria!
    crearProducto(nombre: String!, precio: Float!, stock: Int!, categoriaId: ID!): Producto!
  }
`


const resolvers = {
  Categoria: {
    productos: async (categoriaActual) => {
      return await Producto.findAll({ where: { categoriaId: categoriaActual.id } })
    }
  },
  Producto: {
    categoria: async (productoActual) => {
      return await Categoria.findByPk(productoActual.categoriaId)
    }
  },

  Query: {
    categorias: async () => {
      return await Categoria.findAll()
    },
    
    categoria: async (_padre, { id }) => {
      return await Categoria.findByPk(id)
    },
    
    productos: async (_padre, { minPrecio }) => {
      if (minPrecio !== undefined && minPrecio !== null) {
        return await Producto.findAll({
          where: {
            precio: { [Sequelize.Op.gte]: minPrecio } 
          }
        })
      }
      return await Producto.findAll()
    },

    producto: async (_padre, { id }) => {
      return await Producto.findByPk(id)
    }
  },

  Mutation: {
    crearCategoria: async (_padre, { nombre }) => {
      return await Categoria.create({ nombre })
    },
    
    crearProducto: async (_padre, { nombre, precio, stock, categoriaId }) => {
      return await Producto.create({ nombre, precio, stock, categoriaId })
    }
  }
}

const server = new ApolloServer({ typeDefs, resolvers, csrfPrevention: false })

sequelize.sync({ force: false }) 
  .then(async () => {
    console.log(' Conectado a base de datos relacional SQLite')

    await server.start()

    app.use(
      '/graphql',
      cors(),
      express.json(),
      expressMiddleware(server) 
    )

    const PORT = process.env.PORT || 4000
    app.listen(PORT, () => {
      console.log(` API GraphQL ejecutándose en http://localhost:${PORT}/graphql`)
    })
  })
  .catch(err => {
    console.error(' Error al inicializar SQLite:', err.message)
    process.exit(1)
  })