import { GraphQLID, GraphQLObjectType, GraphQLString } from "graphql";

// مفيش password هنا عن قصد
export const UserGqlType = new GraphQLObjectType({
  name: "UserType",
  fields: {
    _id: { type: GraphQLID },
    userName: { type: GraphQLString },
    email: { type: GraphQLString },
    bio: { type: GraphQLString },
    gender: { type: GraphQLString },
    profilePicture: { type: GraphQLString },
  },
});
