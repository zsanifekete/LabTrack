using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LabTrack.Infrastructure.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddSampleBlockchainDeploymentIdentity : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Samples_BlockchainSampleId",
                table: "Samples");

            migrationBuilder.AddColumn<string>(
                name: "BlockchainChainId",
                table: "Samples",
                type: "character varying(78)",
                maxLength: 78,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "BlockchainContractAddress",
                table: "Samples",
                type: "character varying(42)",
                maxLength: 42,
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Samples_BlockchainDeploymentIdentity",
                table: "Samples",
                columns: new[] { "BlockchainChainId", "BlockchainContractAddress", "BlockchainSampleId" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Samples_BlockchainDeploymentIdentity",
                table: "Samples");

            migrationBuilder.DropColumn(
                name: "BlockchainChainId",
                table: "Samples");

            migrationBuilder.DropColumn(
                name: "BlockchainContractAddress",
                table: "Samples");

            migrationBuilder.CreateIndex(
                name: "IX_Samples_BlockchainSampleId",
                table: "Samples",
                column: "BlockchainSampleId",
                unique: true);
        }
    }
}
