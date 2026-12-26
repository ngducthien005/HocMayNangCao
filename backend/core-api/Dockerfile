FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY CoreApi.sln ./
COPY src/CoreApi/CoreApi.csproj src/CoreApi/
COPY tests/CoreApi.Tests/CoreApi.Tests.csproj tests/CoreApi.Tests/
RUN dotnet restore src/CoreApi/CoreApi.csproj

COPY src/CoreApi/ src/CoreApi/
RUN dotnet publish src/CoreApi/CoreApi.csproj -c Release -o /app/publish --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*
ENV ASPNETCORE_URLS=http://+:8000
ENV DOTNET_RUNNING_IN_CONTAINER=true

COPY --from=build /app/publish .
EXPOSE 8000

ENTRYPOINT ["dotnet", "CoreApi.dll"]
